"""SAM-Verified Scene Object Detection & Click-to-Name Reverse-Labeling for ComfyUI-FrameMaskEditor.

Supports two local vision backends (auto-discovered under ComfyUI/models/LLM):
  - Fast  ('florence2'): Florence-2-large-ft via native comfyui-florence2 ModelPatcher (or transformers fallback)
  - Smart ('qwenvl')   : Qwen3-VL-8B-Instruct via 4-bit NF4 Transformers (auto-unloaded before SAM 3 verification)

Every discovered candidate phrase is immediately tested and scored against SAM 3 on the cached
frame vision features so the UI ONLY displays exact object names SAM 3 actually recognizes.
"""

from __future__ import annotations

from collections import OrderedDict
import gc
import importlib.util
import json
import os
import re
import sys
import time
import uuid
from typing import Any, Callable, Optional, Tuple

import cv2
import numpy as np
import torch
from PIL import Image

try:
    import folder_paths
except Exception:
    folder_paths = None

try:
    import comfy.model_management as mm
except Exception:
    mm = None


_FLORENCE2_CACHE: dict[str, Any] = {}
_SCENE_DETECT_CACHE: OrderedDict[str, dict[str, Any]] = OrderedDict()
_SCENE_CACHE_MAX = 6

# Filler / non-maskable words to drop from candidate SAM phrases
_STOP_PHRASES = {
    "image", "photo", "picture", "frame", "scene", "background", "foreground",
    "view", "shot", "object", "thing", "item", "part", "area", "region",
    "section", "surface", "side", "left", "right", "top", "bottom", "center",
    "middle", "front", "back", "detail", "details", "texture", "color",
    "light", "lighting", "shadow", "shadows", "blur", "camera", "man's", "woman's",
}

_LEADING_ARTICLES = re.compile(
    r"^(?:a|an|the|some|his|her|their|its|this|that|these|those|close-up of|closeup of|part of|piece of|pair of|set of|string of|strand of)\s+",
    re.IGNORECASE,
)

# Common visual compound nouns worth keeping intact when cleaning Florence captions
_PREP_SPLIT = re.compile(
    r"\b(?:is|are|was|were|be|being|been|has|have|had|can|will|would|looks|looking|seems|appears|tied|wrapped|draped|worn|hung|hanging|placed|resting|on|in|of|with|around|over|under|near|beside|behind|against|wearing|holding|carrying|standing|sitting|walking|running|lying|facing|from|to|at|by|through|across|along|that|which|who|where)\b",
    re.IGNORECASE,
)


def _llm_root_dirs() -> list[str]:
    roots: list[str] = []
    if folder_paths is not None:
        try:
            for d in folder_paths.get_folder_paths("LLM"):
                if os.path.isdir(d) and d not in roots:
                    roots.append(d)
        except Exception:
            pass
        try:
            d = os.path.join(folder_paths.models_dir, "LLM")
            if os.path.isdir(d) and d not in roots:
                roots.append(d)
        except Exception:
            pass
    return roots


def _has_weights(dirpath: str) -> bool:
    if not os.path.isdir(dirpath):
        return False
    for fn in os.listdir(dirpath):
        low = fn.lower()
        if low.endswith(".safetensors") or low == "pytorch_model.bin":
            return True
    return False


def find_florence2_dir() -> Optional[str]:
    cands: list[Tuple[int, str]] = []
    for root in _llm_root_dirs():
        for dirpath, dirnames, _ in os.walk(root):
            depth = dirpath[len(root):].count(os.sep)
            if depth > 2:
                dirnames[:] = []
                continue
            base = os.path.basename(dirpath).lower()
            if "florence-2" in base or "florence2" in base:
                if _has_weights(dirpath):
                    prio = 0
                    if "large-ft" in base:
                        prio = 30
                    elif "large" in base:
                        prio = 20
                    elif "base-ft" in base:
                        prio = 15
                    else:
                        prio = 10
                    cands.append((prio, dirpath))
                dirnames[:] = []
    if not cands:
        return None
    cands.sort(key=lambda x: -x[0])
    return cands[0][1]


def find_qwenvl_dir() -> Optional[str]:
    cands: list[Tuple[int, str]] = []
    for root in _llm_root_dirs():
        for dirpath, dirnames, _ in os.walk(root):
            depth = dirpath[len(root):].count(os.sep)
            if depth > 3:
                dirnames[:] = []
                continue
            base = os.path.basename(dirpath).lower()
            if ("qwen3-vl" in base or "qwen2.5-vl" in base or "qwen2-vl" in base) and _has_weights(dirpath):
                if not os.path.isfile(os.path.join(dirpath, "config.json")):
                    continue
                # Prefer 8B / 7B / 4B Instruct over giant 32B for fast interactive modal response
                prio = 10
                if "qwen3-vl-8b" in base:
                    prio = 40
                elif "qwen3-vl-4b" in base:
                    prio = 35
                elif "qwen2.5-vl-7b" in base:
                    prio = 30
                elif "qwen3-vl-2b" in base:
                    prio = 25
                elif "32b" in base:
                    prio = 5
                cands.append((prio, dirpath))
                dirnames[:] = []
    if not cands:
        return None
    cands.sort(key=lambda x: -x[0])
    return cands[0][1]


def get_scene_detect_status() -> dict[str, Any]:
    fl_dir = find_florence2_dir()
    qw_dir = find_qwenvl_dir()
    return {
        "florence2_ready": fl_dir is not None,
        "florence2_name": os.path.basename(fl_dir) if fl_dir else "",
        "qwenvl_ready": qw_dir is not None,
        "qwenvl_name": os.path.basename(qw_dir) if qw_dir else "",
        "default_backend": "florence2" if fl_dir is not None else ("qwenvl" if qw_dir is not None else "none"),
    }


def free_scene_detect_vram() -> list[str]:
    freed: list[str] = []
    entry = _FLORENCE2_CACHE.pop("model", None)
    if entry is not None:
        patcher = entry.get("patcher")
        if patcher is not None and mm is not None:
            unload = getattr(mm, "unload_model_and_clones", None)
            if unload is not None:
                try:
                    unload(patcher)
                except Exception:
                    pass
        hf_model = entry.get("hf_model")
        if hf_model is not None:
            try:
                hf_model.to("cpu")
            except Exception:
                pass
            del hf_model
        freed.append("florence2")
    gc.collect()
    if torch.cuda.is_available():
        try:
            torch.cuda.empty_cache()
        except Exception:
            pass
    return freed


# ---------------------------------------------------------------------------
# Phrase Normalization & Expansion Helpers
# ---------------------------------------------------------------------------

def _clean_phrase(raw: str) -> str:
    s = str(raw or "").strip().lower()
    s = re.sub(r"[\"'`()\[\]{}<>]", " ", s)
    s = re.sub(r"[^a-z0-9\-\s]", " ", s)
    s = re.sub(r"\s+", " ", s).strip(" -")
    # Strip repeated leading articles ("a pair of brown beads" -> "brown beads")
    for _ in range(3):
        nxt = _LEADING_ARTICLES.sub("", s).strip(" -")
        if nxt == s:
            break
        s = nxt
    words = s.split()
    if not words or len(words) > 4:
        return ""
    if s in _STOP_PHRASES or (len(words) == 1 and len(words[0]) <= 2):
        return ""
    return s


def _expand_caption_to_candidates(raw_label: str) -> list[str]:
    """Turn a Florence-2 OD/dense-region label into clean 1-3 word SAM 3 candidate phrases."""
    out: list[str] = []
    if not raw_label:
        return out
    text = str(raw_label).strip().lower()
    # Split on commas / " and " first
    chunks = re.split(r"[,;/]|\band\b", text)
    for chunk in chunks:
        chunk = chunk.strip()
        if not chunk:
            continue
        # Take the head noun phrase before prepositions ("brown beaded necklace around neck" -> "brown beaded necklace")
        parts = _PREP_SPLIT.split(chunk)
        head = parts[0].strip() if parts else chunk
        c_full = _clean_phrase(head)
        if c_full:
            out.append(c_full)
            w = c_full.split()
            # Also yield the 2-word and 1-word noun tail ("brown beaded necklace" -> "beaded necklace", "necklace")
            if len(w) >= 3:
                tail2 = _clean_phrase(" ".join(w[-2:]))
                if tail2 and tail2 != c_full:
                    out.append(tail2)
            if len(w) >= 2:
                tail1 = _clean_phrase(w[-1])
                if tail1 and tail1 != c_full:
                    out.append(tail1)
                # Special visual cue boost for beads/leopard/fur/thread/guard/armor/belt/chain
                if any(k in w for k in ("beaded", "bead", "beads")):
                    out.append("beads")
                if "leopard" in w:
                    out.extend(["leopard print", "leopard skin"])
                if "rudraksha" in w:
                    out.extend(["beads", "beaded necklace"])
                if "thread" in w or "cord" in w or "rope" in w:
                    out.append("thread")
        # Also inspect secondary prepositional chunks (e.g. "... with a leather arm guard" -> "leather arm guard", "arm guard")
        for extra in parts[1:]:
            ce = _clean_phrase(extra)
            if ce and len(ce.split()) <= 3:
                out.append(ce)
                ew = ce.split()
                if len(ew) == 3:
                    t2 = _clean_phrase(" ".join(ew[-2:]))
                    if t2:
                        out.append(t2)
    return out


def _dedupe_phrases(phrases: list[str], limit: int = 28) -> list[str]:
    seen: set[str] = set()
    out: list[str] = []
    for p in phrases:
        cp = _clean_phrase(p)
        if not cp or cp in seen:
            continue
        seen.add(cp)
        out.append(cp)
        if len(out) >= limit:
            break
    return out


# ---------------------------------------------------------------------------
# Backend 1: Fast Local Florence-2 (Native comfyui-florence2 ModelPatcher)
# ---------------------------------------------------------------------------

def _load_florence2() -> dict[str, Any]:
    cached = _FLORENCE2_CACHE.get("model")
    if cached is not None:
        return cached

    model_dir = find_florence2_dir()
    if model_dir is None:
        raise RuntimeError(
            "Florence-2 model not found under ComfyUI/models/LLM/. "
            "Switch to Smart (Qwen3-VL) or install Florence-2-large-ft."
        )

    dtype = torch.float16 if torch.cuda.is_available() else torch.float32

    # Prefer Kijai's native comfyui-florence2 pure-PyTorch ModelPatcher (100% immune to transformers breaks)
    custom_nodes_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    fl_pkg_dir = None
    for cand_name in ("comfyui-florence2", "ComfyUI-Florence2"):
        p = os.path.join(custom_nodes_dir, cand_name)
        if os.path.isdir(os.path.join(p, "model")):
            fl_pkg_dir = p
            break

    if fl_pkg_dir is not None and mm is not None:
        try:
            # Dynamically load comfyui-florence2's load_florence2 cleanly via importlib
            pkg_alias = "_fme_florence2_pkg"
            if pkg_alias not in sys.modules:
                spec = importlib.util.spec_from_file_location(
                    pkg_alias,
                    os.path.join(fl_pkg_dir, "__init__.py"),
                    submodule_search_locations=[fl_pkg_dir],
                )
                pkg_mod = importlib.util.module_from_spec(spec)
                sys.modules[pkg_alias] = pkg_mod
            nodes_alias = f"{pkg_alias}.nodes"
            if nodes_alias not in sys.modules:
                spec_n = importlib.util.spec_from_file_location(
                    nodes_alias,
                    os.path.join(fl_pkg_dir, "nodes.py"),
                )
                nodes_mod = importlib.util.module_from_spec(spec_n)
                sys.modules[nodes_alias] = nodes_mod
                spec_n.loader.exec_module(nodes_mod)
            else:
                nodes_mod = sys.modules[nodes_alias]

            patcher, processor = nodes_mod.load_florence2(model_dir, dtype)
            entry = {
                "kind": "kijai",
                "patcher": patcher,
                "processor": processor,
                "dtype": dtype,
                "model_dir": model_dir,
            }
            _FLORENCE2_CACHE["model"] = entry
            return entry
        except Exception as err:
            print(f"[FrameMaskEditor] Native comfyui-florence2 load fallback ({err}), trying transformers...")

    # Fallback: direct transformers load
    from transformers import AutoModelForCausalLM, AutoProcessor

    device = "cuda" if torch.cuda.is_available() else "cpu"
    processor = AutoProcessor.from_pretrained(model_dir, trust_remote_code=True)
    hf_model = AutoModelForCausalLM.from_pretrained(
        model_dir,
        torch_dtype=dtype,
        trust_remote_code=True,
        attn_implementation="eager",
    ).to(device).eval()
    entry = {
        "kind": "hf",
        "hf_model": hf_model,
        "processor": processor,
        "dtype": dtype,
        "device": device,
        "model_dir": model_dir,
    }
    _FLORENCE2_CACHE["model"] = entry
    return entry


def _run_florence2_tasks(rgb_u8: np.ndarray, tasks: list[str]) -> dict[str, Any]:
    entry = _load_florence2()
    # Resize down to <= 1024px long side for crisp, fast Florence-2 inference
    h, w = rgb_u8.shape[:2]
    max_side = max(h, w)
    if max_side > 1024:
        s = 1024.0 / float(max_side)
        work = cv2.resize(rgb_u8, (max(32, int(round(w * s))), max(32, int(round(h * s)))), interpolation=cv2.INTER_AREA)
    else:
        work = rgb_u8
    wh, ww = work.shape[:2]
    pil_im = Image.fromarray(work, mode="RGB")

    out: dict[str, Any] = {}
    if entry["kind"] == "kijai":
        patcher = entry["patcher"]
        processor = entry["processor"]
        dtype = entry["dtype"]
        mm.load_model_gpu(patcher)
        model = patcher.model
        load_device = patcher.load_device
        img_chw = torch.from_numpy(work.astype(np.float32) / 255.0).permute(2, 0, 1).unsqueeze(0)
        with torch.inference_mode():
            for task in tasks:
                inputs = processor(text=task, images=img_chw)
                gen_ids = model.generate(
                    input_ids=inputs["input_ids"].to(load_device),
                    pixel_values=inputs["pixel_values"].to(dtype=dtype, device=load_device),
                    max_new_tokens=512,
                    do_sample=False,
                    num_beams=3,
                )
                decoded = processor.batch_decode(gen_ids, skip_special_tokens=False)[0]
                parsed = processor.post_process_generation(decoded, task=task, image_size=(ww, wh))
                out[task] = parsed.get(task, parsed)
    else:
        hf_model = entry["hf_model"]
        processor = entry["processor"]
        dtype = entry["dtype"]
        device = entry["device"]
        with torch.inference_mode():
            for task in tasks:
                inputs = processor(text=task, images=pil_im, return_tensors="pt")
                gen_ids = hf_model.generate(
                    input_ids=inputs["input_ids"].to(device),
                    pixel_values=inputs["pixel_values"].to(device=device, dtype=dtype),
                    max_new_tokens=512,
                    do_sample=False,
                    num_beams=3,
                )
                decoded = processor.batch_decode(gen_ids, skip_special_tokens=False)[0]
                parsed = processor.post_process_generation(decoded, task=task, image_size=(ww, wh))
                out[task] = parsed.get(task, parsed)
    return out


def _discover_phrases_florence2(rgb_u8: np.ndarray, is_crop: bool = False) -> list[str]:
    tasks = ["<OD>", "<DENSE_REGION_CAPTION>", "<MORE_DETAILED_CAPTION>"]
    res = _run_florence2_tasks(rgb_u8, tasks)

    raw_labels: list[str] = []
    # Dense region captions first (richer VFX terms like "beaded necklace", "leopard print cloth")
    drc = res.get("<DENSE_REGION_CAPTION>")
    if isinstance(drc, dict):
        raw_labels.extend(str(lbl) for lbl in (drc.get("labels") or []))
    od = res.get("<OD>")
    if isinstance(od, dict):
        raw_labels.extend(str(lbl) for lbl in (od.get("labels") or []))
    cap = res.get("<MORE_DETAILED_CAPTION>")
    if isinstance(cap, str) and cap.strip():
        for sent in re.split(r"[.;]", cap):
            raw_labels.extend(_expand_caption_to_candidates(sent))

    expanded: list[str] = []
    for raw in raw_labels:
        expanded.extend(_expand_caption_to_candidates(raw))
    return _dedupe_phrases(expanded, limit=22 if not is_crop else 12)


# ---------------------------------------------------------------------------
# Backend 2: Smart Local Qwen3-VL-8B-Instruct (4-bit NF4, Auto-Unload)
# ---------------------------------------------------------------------------

def _extract_json_block(text: str) -> Optional[dict]:
    s = str(text or "").strip()
    # Strip markdown fences or <think>...</think>
    s = re.sub(r"<think>.*?</think>", "", s, flags=re.DOTALL).strip()
    s = re.sub(r"^```(?:json)?\s*", "", s, flags=re.IGNORECASE)
    s = re.sub(r"\s*```$", "", s).strip()
    m = re.search(r"\{.*\}", s, flags=re.DOTALL)
    if not m:
        return None
    try:
        return json.loads(m.group(0))
    except Exception:
        return None


def _run_qwenvl_json(rgb_u8: np.ndarray, instruction: str, max_new_tokens: int = 480) -> str:
    model_dir = find_qwenvl_dir()
    if model_dir is None:
        raise RuntimeError(
            "Qwen3-VL model not found under ComfyUI/models/LLM/. "
            "Switch to Fast (Florence-2) or place Qwen3-VL-8B-Instruct in ComfyUI/models/LLM/Qwen/."
        )

    # Free any cached Florence-2 & ask ComfyUI memory manager for ~7.5 GB headroom before Qwen3-VL 4-bit
    free_scene_detect_vram()
    if mm is not None:
        try:
            if torch.cuda.is_available() and hasattr(mm, "free_memory"):
                mm.free_memory(int(7.5 * (1024 ** 3)), mm.get_torch_device())
            mm.soft_empty_cache()
        except Exception:
            pass

    try:
        from transformers import AutoModelForImageTextToText as AutoVLM
    except ImportError:
        from transformers import AutoModelForVision2Seq as AutoVLM
    from transformers import AutoProcessor

    h, w = rgb_u8.shape[:2]
    max_side = max(h, w)
    if max_side > 768:
        s = 768.0 / float(max_side)
        work = cv2.resize(rgb_u8, (max(32, int(round(w * s))), max(32, int(round(h * s)))), interpolation=cv2.INTER_AREA)
    else:
        work = rgb_u8
    pil_im = Image.fromarray(work, mode="RGB")

    load_kwargs: dict[str, Any] = {
        "trust_remote_code": True,
        "low_cpu_mem_usage": True,
        "attn_implementation": "sdpa",
    }
    if torch.cuda.is_available():
        try:
            from transformers import BitsAndBytesConfig
            load_kwargs["quantization_config"] = BitsAndBytesConfig(
                load_in_4bit=True,
                bnb_4bit_compute_dtype=torch.bfloat16,
                bnb_4bit_quant_type="nf4",
                bnb_4bit_use_double_quant=True,
            )
            load_kwargs["device_map"] = {"": 0}
        except Exception:
            load_kwargs["torch_dtype"] = torch.bfloat16
            load_kwargs["device_map"] = "auto"
    else:
        load_kwargs["torch_dtype"] = torch.float32

    processor = None
    model = None
    try:
        processor = AutoProcessor.from_pretrained(model_dir, trust_remote_code=True)
        model = AutoVLM.from_pretrained(model_dir, **load_kwargs).eval()

        messages = [
            {
                "role": "user",
                "content": [
                    {"type": "image", "image": pil_im},
                    {"type": "text", "text": instruction},
                ],
            }
        ]
        chat_text = processor.apply_chat_template(messages, tokenize=False, add_generation_prompt=True)
        inputs = processor(text=[chat_text], images=[pil_im], padding=True, return_tensors="pt")
        target_dev = next(model.parameters()).device
        inputs = {k: (v.to(target_dev) if hasattr(v, "to") else v) for k, v in inputs.items()}

        with torch.inference_mode():
            gen_ids = model.generate(
                **inputs,
                max_new_tokens=max_new_tokens,
                do_sample=False,
                repetition_penalty=1.05,
            )
        in_len = inputs["input_ids"].shape[1]
        trimmed = gen_ids[:, in_len:]
        decoded = processor.batch_decode(trimmed, skip_special_tokens=True)[0]
        return decoded
    finally:
        # Strictly unload Qwen3-VL BEFORE SAM 3 runs so VRAM never spikes!
        if model is not None:
            try:
                model.to("cpu")
            except Exception:
                pass
            del model
        if processor is not None:
            del processor
        gc.collect()
        if torch.cuda.is_available():
            try:
                torch.cuda.empty_cache()
                torch.cuda.synchronize()
            except Exception:
                pass


def _discover_phrases_qwenvl(rgb_u8: np.ndarray, is_crop: bool = False) -> list[str]:
    if is_crop:
        prompt = (
            "Look at the main object, material, clothing patch, jewelry, bead, or accessory centered in this cropped image. "
            "We need to find the exact 1-to-3 word English visual search terms that an open-vocabulary segmentation model (SAM 3) will detect it with. "
            "Provide 8 diverse concrete visual noun phrases from most specific to simple base noun "
            '(for example: ["beads", "beaded necklace", "brown necklace", "rudraksha beads", "wooden beads", "necklace"] '
            'or ["leopard print cloth", "spotted cloth", "leopard skin", "fur loincloth", "animal print fabric", "loincloth"]). '
            'Return ONLY valid JSON with no explanation: {"phrases": ["...", "..."]}'
        )
        raw = _run_qwenvl_json(rgb_u8, prompt, max_new_tokens=220)
        parsed = _extract_json_block(raw)
        cands: list[str] = []
        if isinstance(parsed, dict):
            for key in ("phrases", "aliases", "labels", "items"):
                val = parsed.get(key)
                if isinstance(val, list):
                    for item in val:
                        if isinstance(item, str):
                            cands.append(item)
                        elif isinstance(item, dict):
                            cands.extend(str(a) for a in (item.get("aliases") or []))
                            if item.get("label"):
                                cands.append(str(item["label"]))
        if not cands:
            cands = _expand_caption_to_candidates(raw)
        return _dedupe_phrases(cands, limit=12)

    prompt = (
        "Inspect this film frame for VFX rotoscoping and list EVERY distinct visible object, person, body part, "
        "garment, fabric pattern, jewelry, beads, thread, arm guard, weapon, animal, and prop. "
        "For each distinct item, give 2 short 1-to-3 word concrete visual noun phrases that an open-vocabulary detector (SAM 3) recognizes "
        '(e.g. ["beads", "beaded necklace"], ["leopard print cloth", "loincloth"], ["arm guard", "wristband"], ["bare torso", "chest"], ["pigeon", "bird"]). '
        'Limit to the 14 most prominent distinct items. Return ONLY valid JSON with no markdown or extra text: '
        '{"items": [{"name": "beads", "aliases": ["beads", "beaded necklace"]}]}'
    )
    raw = _run_qwenvl_json(rgb_u8, prompt, max_new_tokens=460)
    parsed = _extract_json_block(raw)
    cands: list[str] = []
    if isinstance(parsed, dict) and isinstance(parsed.get("items"), list):
        for item in parsed["items"]:
            if isinstance(item, str):
                cands.append(item)
            elif isinstance(item, dict):
                if item.get("name"):
                    cands.append(str(item["name"]))
                for a in (item.get("aliases") or []):
                    cands.append(str(a))
    elif isinstance(parsed, dict) and isinstance(parsed.get("phrases"), list):
        cands.extend(str(p) for p in parsed["phrases"])
    else:
        cands = _expand_caption_to_candidates(raw)
    return _dedupe_phrases(cands, limit=20)


# ---------------------------------------------------------------------------
# SAM 3 Fast Batch Verifier & Deduplicator
# ---------------------------------------------------------------------------

def _mask_geometry(mask_u8: np.ndarray) -> Tuple[list[int], list[int], float]:
    """Return (bbox [x0,y0,x1,y1], pill_anchor [ax,ay], area_frac) for a binary uint8 mask."""
    h, w = mask_u8.shape[:2]
    ys, xs = np.where(mask_u8 > 127)
    if len(xs) == 0:
        return [0, 0, 0, 0], [0, 0], 0.0
    x0, x1 = int(xs.min()), int(xs.max())
    y0, y1 = int(ys.min()), int(ys.max())
    area_frac = float(len(xs)) / float(max(1, h * w))

    # Place label pill directly above the largest connected component's top center
    n_lbl, lbls, stats, _ = cv2.connectedComponentsWithStats((mask_u8 > 127).astype(np.uint8), connectivity=8)
    if n_lbl > 1:
        areas = [int(stats[i, cv2.CC_STAT_AREA]) for i in range(1, n_lbl)]
        best_i = 1 + int(np.argmax(areas))
        bx = int(stats[best_i, cv2.CC_STAT_LEFT])
        by = int(stats[best_i, cv2.CC_STAT_TOP])
        bw = int(stats[best_i, cv2.CC_STAT_WIDTH])
        ax = bx + bw // 2
        ay = max(14, by)
    else:
        ax = (x0 + x1) // 2
        ay = max(14, y0)
    return [x0, y0, x1, y1], [int(ax), int(ay)], area_frac


def _binary_iou(a_u8: np.ndarray, b_u8: np.ndarray) -> float:
    a = a_u8 > 127
    b = b_u8 > 127
    inter = int(np.logical_and(a, b).sum())
    if inter == 0:
        return 0.0
    union = int(np.logical_or(a, b).sum())
    return float(inter) / float(max(1, union))


def _store_scan_cache(scan_id: str, masks_by_id: dict[int, np.ndarray], width: int, height: int) -> None:
    _SCENE_DETECT_CACHE[scan_id] = {
        "masks": masks_by_id,
        "width": int(width),
        "height": int(height),
        "ts": time.time(),
    }
    _SCENE_DETECT_CACHE.move_to_end(scan_id)
    while len(_SCENE_DETECT_CACHE) > _SCENE_CACHE_MAX:
        _SCENE_DETECT_CACHE.popitem(last=False)


def get_cached_detect_mask(scan_id: str, item_id: int) -> Optional[np.ndarray]:
    entry = _SCENE_DETECT_CACHE.get(str(scan_id or ""))
    if entry is None:
        return None
    _SCENE_DETECT_CACHE.move_to_end(str(scan_id))
    return entry["masks"].get(int(item_id))


def run_scene_detect_sam3(
    *,
    rgb_u8: np.ndarray,
    backend: str,
    threshold: float,
    sam3_model,
    sam3_clip,
    sam3_core_detect_fn: Callable,
    prepare_work_frame_fn: Callable,
    frame_digest_fn: Callable,
    vision_cache_ctx: Callable,
    expand_text_fn: Callable,
    encode_text_fn: Callable,
) -> dict[str, Any]:
    """Discover candidate phrases with Florence-2 or Qwen3-VL, then verify & rank every phrase with SAM 3."""
    t0 = time.perf_counter()
    h, w = rgb_u8.shape[:2]

    chosen_backend = str(backend or "auto").lower().strip()
    status = get_scene_detect_status()
    if chosen_backend in ("auto", ""):
        chosen_backend = status["default_backend"]
    if chosen_backend == "florence2" and not status["florence2_ready"] and status["qwenvl_ready"]:
        chosen_backend = "qwenvl"
    elif chosen_backend == "qwenvl" and not status["qwenvl_ready"] and status["florence2_ready"]:
        chosen_backend = "florence2"
    if chosen_backend not in ("florence2", "qwenvl"):
        raise RuntimeError(
            "No local vision model found under ComfyUI/models/LLM/ (need Florence-2-large-ft or Qwen3-VL-8B-Instruct)."
        )

    # Step 1: Discover candidate phrases via VLM
    t_vlm0 = time.perf_counter()
    if chosen_backend == "qwenvl":
        candidates = _discover_phrases_qwenvl(rgb_u8, is_crop=False)
    else:
        candidates = _discover_phrases_florence2(rgb_u8, is_crop=False)
    vlm_ms = int(round((time.perf_counter() - t_vlm0) * 1000.0))

    if not candidates:
        return {
            "ok": True,
            "scan_id": "",
            "backend": chosen_backend,
            "candidates_tested": 0,
            "items": [],
            "vlm_ms": vlm_ms,
            "sam_ms": 0,
            "ms": int(round((time.perf_counter() - t0) * 1000.0)),
        }

    # Step 2: Verify every candidate phrase against SAM 3 (vision backbone computed ONCE!)
    t_sam0 = time.perf_counter()
    det_thresh = float(np.clip(threshold, 0.25, 0.90))
    frame_t, _, _, ww, wh = prepare_work_frame_fn(rgb_u8)
    fkey = frame_digest_fn(rgb_u8)

    raw_hits: list[dict[str, Any]] = []
    with vision_cache_ctx(sam3_model, fkey):
        for phrase in candidates:
            expanded = expand_text_fn(phrase)
            if not expanded:
                continue
            try:
                cond = encode_text_fn(sam3_clip, expanded)
                out = sam3_core_detect_fn(
                    model=sam3_model,
                    image=frame_t,
                    conditioning=cond,
                    threshold=det_thresh,
                    refine_iterations=1,
                    individual_masks=True,
                )
            except Exception:
                continue

            masks_t, boxes = out.result[0], out.result[1]
            frame_boxes = boxes[0] if boxes else []
            cnt = len(frame_boxes)
            if cnt <= 0 or masks_t.shape[0] <= 0:
                continue

            best_score = max((float(b.get("score", 0.0)) for b in frame_boxes), default=0.0)
            if best_score < det_thresh:
                continue

            merged = masks_t.detach().float().clamp(0.0, 1.0).amax(dim=0).cpu().numpy()
            work_u8 = (merged >= 0.5).astype(np.uint8) * 255
            area_work = float((work_u8 > 127).mean())
            # Reject near-empty dust (<0.02% pixels) or degenerate full-frame wash (>92% pixels)
            if area_work < 0.0002 or area_work > 0.92:
                continue

            raw_hits.append({
                "label": phrase,
                "score": best_score,
                "count": int(cnt),
                "work_u8": work_u8,
                "area_frac": area_work,
            })

    sam_ms = int(round((time.perf_counter() - t_sam0) * 1000.0))

    # Step 3: Deduplicate overlapping synonyms (IoU >= 0.72), keeping highest SAM-3 score + recording aliases
    raw_hits.sort(key=lambda x: (-x["score"], -len(x["label"].split()), x["area_frac"]))
    merged_hits: list[dict[str, Any]] = []
    for hit in raw_hits:
        matched_parent = None
        for parent in merged_hits:
            if _binary_iou(hit["work_u8"], parent["work_u8"]) >= 0.72:
                matched_parent = parent
                break
        if matched_parent is not None:
            if hit["label"] != matched_parent["label"]:
                matched_parent["aliases"].append({
                    "label": hit["label"],
                    "score": round(float(hit["score"]), 3),
                })
        else:
            hit["aliases"] = []
            merged_hits.append(hit)

    # Sort final items: high SAM score first, and cap at 18 clean objects
    merged_hits.sort(key=lambda x: (-x["score"], x["area_frac"]))
    merged_hits = merged_hits[:18]

    scan_id = uuid.uuid4().hex[:12]
    masks_by_id: dict[int, np.ndarray] = {}
    items_out: list[dict[str, Any]] = []

    for idx, hit in enumerate(merged_hits):
        wu8 = hit["work_u8"]
        if ww != w or wh != h:
            full_u8 = cv2.resize(wu8, (w, h), interpolation=cv2.INTER_LINEAR)
            full_u8 = (full_u8 >= 128).astype(np.uint8) * 255
        else:
            full_u8 = wu8
        bbox, anchor, area_frac = _mask_geometry(full_u8)
        masks_by_id[idx] = full_u8
        items_out.append({
            "id": idx,
            "label": hit["label"],
            "score": round(float(hit["score"]), 3),
            "count": int(hit["count"]),
            "bbox": bbox,
            "anchor": anchor,
            "area_frac": round(float(area_frac), 4),
            "aliases": hit["aliases"][:4],
        })

    _store_scan_cache(scan_id, masks_by_id, w, h)
    total_ms = int(round((time.perf_counter() - t0) * 1000.0))
    return {
        "ok": True,
        "scan_id": scan_id,
        "backend": chosen_backend,
        "candidates_tested": len(candidates),
        "items": items_out,
        "vlm_ms": vlm_ms,
        "sam_ms": sam_ms,
        "ms": total_ms,
    }


def run_name_click_sam3(
    *,
    rgb_u8: np.ndarray,
    click_x: float,
    click_y: float,
    backend: str,
    threshold: float,
    sam3_model,
    sam3_clip,
    sam3_segment_points_fn: Callable,
    sam3_core_detect_fn: Callable,
    prepare_work_frame_fn: Callable,
    frame_digest_fn: Callable,
    vision_cache_ctx: Callable,
    expand_text_fn: Callable,
    encode_text_fn: Callable,
) -> dict[str, Any]:
    """Reverse-engineer the exact SAM 3 text name(s) that match the specific object clicked at (click_x, click_y)."""
    t0 = time.perf_counter()
    h, w = rgb_u8.shape[:2]
    cx = float(np.clip(click_x, 0, w - 1))
    cy = float(np.clip(click_y, 0, h - 1))

    chosen_backend = str(backend or "auto").lower().strip()
    status = get_scene_detect_status()
    if chosen_backend in ("auto", ""):
        chosen_backend = status["default_backend"]
    if chosen_backend == "florence2" and not status["florence2_ready"] and status["qwenvl_ready"]:
        chosen_backend = "qwenvl"
    elif chosen_backend == "qwenvl" and not status["qwenvl_ready"] and status["florence2_ready"]:
        chosen_backend = "florence2"
    if chosen_backend not in ("florence2", "qwenvl"):
        raise RuntimeError("No local vision model found under ComfyUI/models/LLM/.")

    # Step 1: Segment the exact clicked object with SAM 3 point-click to get ground-truth mask + tight crop
    click_u8 = sam3_segment_points_fn(sam3_model, rgb_u8, [(cx, cy)], neg_pts=None, stroke_mode=False)
    if not (click_u8 > 127).any():
        # Fallback small ROI circle around click if SAM click missed a tiny 3px bead
        click_u8 = np.zeros((h, w), dtype=np.uint8)
        rad = max(12, int(round(min(h, w) * 0.03)))
        cv2.circle(click_u8, (int(round(cx)), int(round(cy))), rad, 255, -1)

    cbbox, canchor, click_area = _mask_geometry(click_u8)
    x0, y0, x1, y1 = cbbox
    bw = max(32, x1 - x0)
    bh = max(32, y1 - y0)
    # Padded context crop so VLM sees both the object and how it sits on body/clothing
    pad_x = max(48, int(round(bw * 0.45)))
    pad_y = max(48, int(round(bh * 0.45)))
    rx0 = max(0, x0 - pad_x)
    ry0 = max(0, y0 - pad_y)
    rx1 = min(w, x1 + pad_x)
    ry1 = min(h, y1 + pad_y)
    crop_rgb = rgb_u8[ry0:ry1, rx0:rx1].copy()

    # Step 2: Ask VLM for candidate short SAM-friendly phrases describing this specific cropped object
    t_vlm0 = time.perf_counter()
    if chosen_backend == "qwenvl":
        # Highlight target lightly with thin cyan outline on crop copy so Qwen locks onto the exact clicked part
        crop_vis = crop_rgb.copy()
        sub_m = (click_u8[ry0:ry1, rx0:rx1] > 127).astype(np.uint8)
        cnts, _ = cv2.findContours(sub_m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        cv2.drawContours(crop_vis, cnts, -1, (45, 212, 191), 2)
        candidates = _discover_phrases_qwenvl(crop_vis, is_crop=True)
    else:
        candidates = _discover_phrases_florence2(crop_rgb, is_crop=True)
    vlm_ms = int(round((time.perf_counter() - t_vlm0) * 1000.0))

    # Step 3: Verify every candidate against FULL-FRAME cached SAM 3 and rank by overlap with clicked object!
    t_sam0 = time.perf_counter()
    det_thresh = float(np.clip(min(threshold, 0.45), 0.25, 0.85))
    frame_t, _, _, ww, wh = prepare_work_frame_fn(rgb_u8)
    fkey = frame_digest_fn(rgb_u8)
    click_work = (
        cv2.resize(click_u8, (ww, wh), interpolation=cv2.INTER_NEAREST) > 127
        if (ww != w or wh != h)
        else (click_u8 > 127)
    )
    click_px = max(1, int(click_work.sum()))

    ranked: list[dict[str, Any]] = []
    with vision_cache_ctx(sam3_model, fkey):
        for phrase in candidates:
            expanded = expand_text_fn(phrase)
            if not expanded:
                continue
            try:
                cond = encode_text_fn(sam3_clip, expanded)
                out = sam3_core_detect_fn(
                    model=sam3_model,
                    image=frame_t,
                    conditioning=cond,
                    threshold=det_thresh,
                    refine_iterations=1,
                    individual_masks=True,
                )
            except Exception:
                continue

            masks_t, boxes = out.result[0], out.result[1]
            frame_boxes = boxes[0] if boxes else []
            cnt = len(frame_boxes)
            if cnt <= 0 or masks_t.shape[0] <= 0:
                continue

            best_score = max((float(b.get("score", 0.0)) for b in frame_boxes), default=0.0)
            merged = masks_t.detach().float().clamp(0.0, 1.0).amax(dim=0).cpu().numpy()
            cand_bool = merged >= 0.5
            cand_px = int(cand_bool.sum())
            if cand_px <= 0:
                continue

            inter = int(np.logical_and(cand_bool, click_work).sum())
            recall = float(inter) / float(click_px)
            union = int(np.logical_or(cand_bool, click_work).sum())
            iou = float(inter) / float(max(1, union))
            area_frac = float(cand_px) / float(max(1, ww * wh))

            # Must meaningfully cover the clicked region
            if recall < 0.30:
                continue
            # Reject full-frame background spill when clicking a local object
            if area_frac > 0.78 and click_area < 0.25:
                continue

            # Penalize single-blob overspilling (e.g., "person" when clicking a tiny bead),
            # but do NOT penalize multi-instance hits (e.g., "beads" hitting all 15 beads!)
            overspill_pen = 0.0
            if cnt == 1 and cand_px > 5 * click_px:
                overspill_pen = min(0.45, 0.12 * np.log2(cand_px / float(click_px)))

            rank_score = 0.45 * recall + 0.30 * iou + 0.25 * best_score - overspill_pen
            ranked.append({
                "label": phrase,
                "score": best_score,
                "count": int(cnt),
                "recall": recall,
                "iou": iou,
                "rank": rank_score,
                "work_u8": (cand_bool.astype(np.uint8) * 255),
                "area_frac": area_frac,
            })

    sam_ms = int(round((time.perf_counter() - t_sam0) * 1000.0))
    ranked.sort(key=lambda x: (-x["rank"], -x["score"]))
    ranked = ranked[:6]

    scan_id = uuid.uuid4().hex[:12]
    masks_by_id: dict[int, np.ndarray] = {}
    items_out: list[dict[str, Any]] = []

    for idx, hit in enumerate(ranked):
        wu8 = hit["work_u8"]
        if ww != w or wh != h:
            full_u8 = cv2.resize(wu8, (w, h), interpolation=cv2.INTER_LINEAR)
            full_u8 = (full_u8 >= 128).astype(np.uint8) * 255
        else:
            full_u8 = wu8
        bbox, anchor, area_frac = _mask_geometry(full_u8)
        masks_by_id[idx] = full_u8
        items_out.append({
            "id": idx,
            "label": hit["label"],
            "score": round(float(hit["score"]), 3),
            "count": int(hit["count"]),
            "click_recall": round(float(hit["recall"]), 3),
            "click_iou": round(float(hit["iou"]), 3),
            "bbox": bbox,
            "anchor": canchor if idx == 0 else anchor,
            "area_frac": round(float(area_frac), 4),
            "aliases": [],
        })

    _store_scan_cache(scan_id, masks_by_id, w, h)
    total_ms = int(round((time.perf_counter() - t0) * 1000.0))
    return {
        "ok": True,
        "scan_id": scan_id,
        "backend": chosen_backend,
        "candidates_tested": len(candidates),
        "click_bbox": cbbox,
        "click_anchor": canchor,
        "items": items_out,
        "vlm_ms": vlm_ms,
        "sam_ms": sam_ms,
        "ms": total_ms,
    }
