from __future__ import annotations

from collections import OrderedDict
import contextlib
import hashlib
import io
import json
import os
import re
import sys
import threading
import time
from typing import Optional, Tuple

import cv2
import numpy as np
import torch
import torch.nn.functional as F
from PIL import Image, ImageOps

try:
    import folder_paths
except Exception:
    folder_paths = None

try:
    from aiohttp import web
    from server import PromptServer
except Exception:
    web = None
    PromptServer = None


try:
    from .scene_detect import (
        free_scene_detect_vram,
        get_cached_detect_mask,
        get_scene_detect_status,
        run_name_click_sam3,
        run_scene_detect_sam3,
    )
except Exception:
    from scene_detect import (
        free_scene_detect_vram,
        get_cached_detect_mask,
        get_scene_detect_status,
        run_name_click_sam3,
        run_scene_detect_sam3,
    )


IMAGE_EXTS = {".png", ".jpg", ".jpeg", ".webp", ".bmp", ".tif", ".tiff"}
VIDEO_EXTS = {".mp4", ".mov", ".mkv", ".avi", ".webm", ".m4v", ".gif"}
MEDIA_EXTS = IMAGE_EXTS | VIDEO_EXTS

# In-memory cache of wired IMAGE / MASK batches + optional SAM3 refs per node_id
_LIVE_NODE_CACHE: dict[str, dict] = {}
_LIVE_TRACK_CACHE: dict[str, dict] = {}
_GLOBAL_SAM3_CACHE: dict[str, dict] = {}
_REFRESH_NONCE: dict[str, int] = {}
_REFRESH_GLOBAL_SEQ: int = 0
_SAM3_WORD_CACHE: OrderedDict = OrderedDict()
_SAM3_VISION_CACHE: OrderedDict = OrderedDict()
_BG_MODEL_CACHE: OrderedDict = OrderedDict()
_BG_MATTE_CACHE: OrderedDict = OrderedDict()
_AI_LOCK = threading.Lock()

SAM3_WORK_SIDE = 2048
SAM3_MATCHES_MAX = 16
SAM3_REFINE_PASSES = 2
SAM3_WORDS_KEPT = 256
SAM3_VISION_KEPT = 3
BG_MODELS_KEPT = 2
BG_MATTES_KEPT = 8
BG_MODEL_FOLDER = "background_removal"
BG_PREFERRED = "birefnet.safetensors"


def _safe_id(raw: str) -> str:
    cleaned = re.sub(r"[^a-zA-Z0-9_.-]+", "_", str(raw or "default")).strip("._")
    return cleaned or "default"


def _get_dirs() -> Tuple[str, str, str]:
    if folder_paths is not None:
        in_dir = folder_paths.get_input_directory()
        out_dir = folder_paths.get_output_directory()
        tmp_dir = folder_paths.get_temp_directory()
    else:
        base = os.path.abspath(".")
        in_dir = os.path.join(base, "input")
        out_dir = os.path.join(base, "output")
        tmp_dir = os.path.join(base, "temp")
    os.makedirs(in_dir, exist_ok=True)
    os.makedirs(out_dir, exist_ok=True)
    os.makedirs(tmp_dir, exist_ok=True)
    return in_dir, out_dir, tmp_dir


def _mask_storage_dir() -> str:
    in_dir, _, _ = _get_dirs()
    d = os.path.join(in_dir, "frame_mask_editor")
    os.makedirs(d, exist_ok=True)
    return d


def _list_media_files(source_mode: str = "input folder") -> list[str]:
    in_dir, out_dir, _ = _get_dirs()
    root = out_dir if str(source_mode) == "output folder" else in_dir
    if not os.path.isdir(root):
        return [""]
    found = []
    for dirpath, dirnames, filenames in os.walk(root):
        # Skip our internal saved mask folder so mask PNGs don't clutter media list
        dirnames[:] = [d for d in dirnames if d not in ("frame_mask_editor", "__pycache__", ".git")]
        for fn in filenames:
            ext = os.path.splitext(fn)[1].lower()
            if ext in MEDIA_EXTS:
                rel = os.path.relpath(os.path.join(dirpath, fn), root).replace("\\", "/")
                found.append(rel)
    found.sort(key=lambda s: s.lower())
    return found if found else [""]


def _resolve_media_path(media_file: str, source_mode: str = "input folder") -> Optional[str]:
    name = (media_file or "").strip()
    if not name:
        return None
    in_dir, out_dir, tmp_dir = _get_dirs()
    if name.endswith(" [output]"):
        root = out_dir
        rel = name[: -len(" [output]")].strip()
    elif name.endswith(" [temp]"):
        root = tmp_dir
        rel = name[: -len(" [temp]")].strip()
    elif name.endswith(" [input]"):
        root = in_dir
        rel = name[: -len(" [input]")].strip()
    else:
        root = out_dir if str(source_mode) == "output folder" else in_dir
        rel = name

    cand = os.path.abspath(os.path.join(root, rel))
    root_abs = os.path.abspath(root)
    if not (cand == root_abs or cand.startswith(root_abs + os.sep)):
        return None
    return cand if os.path.isfile(cand) else None


def _resolve_mask_path(mask_file: str) -> Optional[str]:
    name = (mask_file or "").strip()
    if not name:
        return None
    in_dir, _, tmp_dir = _get_dirs()
    mask_dir = _mask_storage_dir()
    for base in (mask_dir, in_dir, tmp_dir):
        cand = os.path.abspath(os.path.join(base, name))
        base_abs = os.path.abspath(base)
        if cand.startswith(base_abs + os.sep) and os.path.isfile(cand):
            return cand
    return None


def _read_media_info(path: str) -> dict:
    ext = os.path.splitext(path)[1].lower()
    if ext in VIDEO_EXTS and ext != ".gif":
        cap = cv2.VideoCapture(path)
        if not cap.isOpened():
            return {"frame_count": 1, "width": 512, "height": 512, "fps": 24.0}
        count = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
        w = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH) or 512)
        h = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT) or 512)
        fps = float(cap.get(cv2.CAP_PROP_FPS) or 24.0)
        cap.release()
        return {"frame_count": max(1, count), "width": w, "height": h, "fps": fps}

    with Image.open(path) as im:
        n_frames = int(getattr(im, "n_frames", 1) or 1)
        im_ex = ImageOps.exif_transpose(im)
        w, h = im_ex.size
    return {"frame_count": max(1, n_frames), "width": int(w), "height": int(h), "fps": 24.0}


def _load_media_frame_rgb_alpha(path: str, frame_index: int) -> Tuple[np.ndarray, Optional[np.ndarray], int]:
    """Return (rgb_u8 [H,W,3], alpha_f32 [H,W] or None, total_frames)."""
    ext = os.path.splitext(path)[1].lower()
    if ext in VIDEO_EXTS and ext != ".gif":
        cap = cv2.VideoCapture(path)
        if not cap.isOpened():
            raise ValueError(f"Could not open video file: {path}")
        total = max(1, int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 1))
        idx = max(0, min(int(frame_index), total - 1))
        cap.set(cv2.CAP_PROP_POS_FRAMES, idx)
        ok, bgr = cap.read()
        if not ok or bgr is None:
            cap.set(cv2.CAP_PROP_POS_FRAMES, 0)
            ok, bgr = cap.read()
        cap.release()
        if not ok or bgr is None:
            raise ValueError(f"Could not decode frame {idx} from: {path}")
        rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
        return rgb, None, total

    with Image.open(path) as im:
        total = max(1, int(getattr(im, "n_frames", 1) or 1))
        idx = max(0, min(int(frame_index), total - 1))
        if total > 1:
            im.seek(idx)
        im_ex = ImageOps.exif_transpose(im)
        has_alpha = "A" in im_ex.getbands()
        if has_alpha:
            rgba = np.array(im_ex.convert("RGBA"), dtype=np.uint8)
            rgb = rgba[:, :, :3].copy()
            # Alpha mask: transparent areas (alpha < 1) -> 1 - alpha (ComfyUI convention)
            alpha_f = 1.0 - (rgba[:, :, 3].astype(np.float32) / 255.0)
            if float(alpha_f.max()) <= 1e-4:
                alpha_f = None
            return rgb, alpha_f, total
        rgb = np.array(im_ex.convert("RGB"), dtype=np.uint8)
        return rgb, None, total


def _load_saved_mask(mask_file: str, target_h: int, target_w: int) -> Optional[np.ndarray]:
    path = _resolve_mask_path(mask_file)
    if path is None:
        return None
    with Image.open(path) as im:
        arr = np.array(im.convert("L"), dtype=np.float32) / 255.0
    if arr.shape[0] != target_h or arr.shape[1] != target_w:
        arr = cv2.resize(arr, (target_w, target_h), interpolation=cv2.INTER_NEAREST)
    return np.clip(arr, 0.0, 1.0)


# ---------------------------------------------------------------------------
# SeC-4B Precision Mask Conditioning Pipeline
# ---------------------------------------------------------------------------

def _remove_small_islands(mask_bin: np.ndarray, min_area: int) -> np.ndarray:
    if min_area <= 0:
        return mask_bin
    u8 = (mask_bin > 0).astype(np.uint8)
    num_labels, labels, stats, _ = cv2.connectedComponentsWithStats(u8, connectivity=8)
    if num_labels <= 1:
        return mask_bin
    keep = np.zeros_like(u8)
    for lbl in range(1, num_labels):
        if int(stats[lbl, cv2.CC_STAT_AREA]) >= min_area:
            keep[labels == lbl] = 1
    # Never wipe the entire mask if every component was below min_area: keep largest
    if not keep.any():
        areas = [int(stats[lbl, cv2.CC_STAT_AREA]) for lbl in range(1, num_labels)]
        best = 1 + int(np.argmax(areas))
        keep[labels == best] = 1
    return keep.astype(np.float32)


def _fill_small_pinholes(mask_bin: np.ndarray, max_hole_area: int) -> np.ndarray:
    if max_hole_area <= 0:
        return mask_bin
    inv = (mask_bin <= 0).astype(np.uint8)
    h, w = inv.shape
    num_labels, labels, stats, _ = cv2.connectedComponentsWithStats(inv, connectivity=8)
    if num_labels <= 1:
        return mask_bin
    out = (mask_bin > 0).astype(np.uint8)
    for lbl in range(1, num_labels):
        x = int(stats[lbl, cv2.CC_STAT_LEFT])
        y = int(stats[lbl, cv2.CC_STAT_TOP])
        bw = int(stats[lbl, cv2.CC_STAT_WIDTH])
        bh = int(stats[lbl, cv2.CC_STAT_HEIGHT])
        area = int(stats[lbl, cv2.CC_STAT_AREA])
        touches_border = (x == 0) or (y == 0) or (x + bw >= w) or (y + bh >= h)
        if not touches_border and area <= max_hole_area:
            out[labels == lbl] = 1
    return out.astype(np.float32)


def _grabcut_edge_snap(rgb_u8: np.ndarray, mask_bin: np.ndarray) -> np.ndarray:
    """Narrow-band GrabCut refinement: locks painted edges onto real RGB silhouettes
    while preserving interior painted core and exterior background untouched."""
    h, w = mask_bin.shape
    u8 = (mask_bin > 0.5).astype(np.uint8)
    if not u8.any() or u8.all():
        return mask_bin

    # Work at <= 1024px max side for fast (<120ms) execution, then upscale cleanly
    max_side = max(h, w)
    scale = 1.0 if max_side <= 1024 else (1024.0 / float(max_side))
    sw = max(32, int(round(w * scale)))
    sh = max(32, int(round(h * scale)))

    img_s = cv2.resize(rgb_u8, (sw, sh), interpolation=cv2.INTER_AREA) if scale < 1.0 else rgb_u8
    m_s = cv2.resize(u8, (sw, sh), interpolation=cv2.INTER_NEAREST) if scale < 1.0 else u8

    band = max(4, int(round(min(sw, sh) * 0.014)))
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * band + 1, 2 * band + 1))
    sure_fg = cv2.erode(m_s, k, iterations=1)
    prob_outer = cv2.dilate(m_s, k, iterations=1)

    gc_mask = np.full((sh, sw), cv2.GC_BGD, dtype=np.uint8)
    gc_mask[prob_outer > 0] = cv2.GC_PR_BGD
    gc_mask[m_s > 0] = cv2.GC_PR_FGD
    gc_mask[sure_fg > 0] = cv2.GC_FGD

    # GrabCut requires at least one FG and one BG pixel
    if not np.any((gc_mask == cv2.GC_FGD) | (gc_mask == cv2.GC_PR_FGD)):
        return mask_bin
    if not np.any((gc_mask == cv2.GC_BGD) | (gc_mask == cv2.GC_PR_BGD)):
        return mask_bin

    bgd_model = np.zeros((1, 65), np.float64)
    fgd_model = np.zeros((1, 65), np.float64)
    try:
        cv2.grabCut(
            cv2.cvtColor(img_s, cv2.COLOR_RGB2BGR),
            gc_mask,
            None,
            bgd_model,
            fgd_model,
            3,
            cv2.GC_INIT_WITH_MASK,
        )
        refined = np.where((gc_mask == cv2.GC_FGD) | (gc_mask == cv2.GC_PR_FGD), 1.0, 0.0).astype(np.float32)
        if not refined.any():
            return mask_bin
        if scale < 1.0:
            refined = cv2.resize(refined, (w, h), interpolation=cv2.INTER_LINEAR)
            refined = (refined >= 0.5).astype(np.float32)
        return refined
    except Exception:
        return mask_bin


def _box_mean(img: np.ndarray, radius: int) -> np.ndarray:
    k = 2 * int(radius) + 1
    return cv2.boxFilter(
        img.astype(np.float32, copy=False),
        ddepth=-1,
        ksize=(k, k),
        normalize=True,
        borderType=cv2.BORDER_REFLECT_101,
    )


def _guided_filter_color(
    guide_3ch: np.ndarray,
    mask_f32: np.ndarray,
    radius: int = 4,
    eps: float = 1e-4,
) -> np.ndarray:
    """Zero-dependency 3-channel Color Guided Filter (He et al.).
    guide_3ch: (H, W, 3) float32; mask_f32: (H, W) float32 in [0, 1].
    """
    I_r = guide_3ch[..., 0]
    I_g = guide_3ch[..., 1]
    I_b = guide_3ch[..., 2]
    p = mask_f32.astype(np.float32, copy=False)

    mean_r = _box_mean(I_r, radius)
    mean_g = _box_mean(I_g, radius)
    mean_b = _box_mean(I_b, radius)
    mean_p = _box_mean(p, radius)

    cov_rp = _box_mean(I_r * p, radius) - mean_r * mean_p
    cov_gp = _box_mean(I_g * p, radius) - mean_g * mean_p
    cov_bp = _box_mean(I_b * p, radius) - mean_b * mean_p

    # Symmetric 3x3 covariance matrix (Sigma + eps * I)
    var_rr = _box_mean(I_r * I_r, radius) - mean_r * mean_r + eps
    var_rg = _box_mean(I_r * I_g, radius) - mean_r * mean_g
    var_rb = _box_mean(I_r * I_b, radius) - mean_r * mean_b
    var_gg = _box_mean(I_g * I_g, radius) - mean_g * mean_g + eps
    var_gb = _box_mean(I_g * I_b, radius) - mean_g * mean_b
    var_bb = _box_mean(I_b * I_b, radius) - mean_b * mean_b + eps

    # Analytic symmetric 3x3 cofactors
    c_rr = var_gg * var_bb - var_gb * var_gb
    c_rg = var_rb * var_gb - var_rg * var_bb
    c_rb = var_rg * var_gb - var_rb * var_gg
    c_gg = var_rr * var_bb - var_rb * var_rb
    c_gb = var_rg * var_rb - var_rr * var_gb
    c_bb = var_rr * var_gg - var_rg * var_rg

    det = var_rr * c_rr + var_rg * c_rg + var_rb * c_rb
    inv_det = 1.0 / np.maximum(det, 1e-12)

    a_r = (c_rr * cov_rp + c_rg * cov_gp + c_rb * cov_bp) * inv_det
    a_g = (c_rg * cov_rp + c_gg * cov_gp + c_gb * cov_bp) * inv_det
    a_b = (c_rb * cov_rp + c_gb * cov_gp + c_bb * cov_bp) * inv_det

    b = mean_p - (a_r * mean_r + a_g * mean_g + a_b * mean_b)

    q = (
        _box_mean(a_r, radius) * I_r
        + _box_mean(a_g, radius) * I_g
        + _box_mean(a_b, radius) * I_b
        + _box_mean(b, radius)
    )
    return np.clip(q, 0.0, 1.0).astype(np.float32)


def _apply_guided_edge_refine(rgb_u8: np.ndarray, mask_f32: np.ndarray, mode: str) -> np.ndarray:
    """Snap a rough mask tightly onto physical RGB or chroma-boosted CIELAB object edges."""
    if float(mask_f32.max()) <= 1e-4 or float(mask_f32.min()) >= 1.0 - 1e-4:
        return mask_f32

    if mode == "guided_snap":
        rgb_f32 = rgb_u8.astype(np.float32) / 255.0
        return _guided_filter_color(rgb_f32, mask_f32, radius=6, eps=1e-3)

    if mode == "guided_thin_snap":
        # Chroma-boosted CIELAB centered on neutral (0.5) separates colored beads/threads from skin shading
        lab = cv2.cvtColor(rgb_u8, cv2.COLOR_RGB2LAB).astype(np.float32) / 255.0
        lab[..., 0] = lab[..., 0] * 0.65
        lab[..., 1] = (lab[..., 1] - 0.5) * 1.40 + 0.5
        lab[..., 2] = (lab[..., 2] - 0.5) * 1.40 + 0.5
        q = _guided_filter_color(lab, mask_f32, radius=3, eps=1e-4)
        q = _guided_filter_color(lab, q, radius=2, eps=5e-5)
        return q

    return mask_f32


def _condition_mask_for_sec(
    raw_mask: np.ndarray,
    rgb_u8: np.ndarray,
    sec_binarize: bool = True,
    threshold: float = 0.50,
    min_island_area: int = 64,
    fill_pinholes_px: int = 32,
    edge_grow_px: int = 0,
    edge_refine: str = "smooth_edges",
    feather_px: int = 0,
    invert_mask: bool = False,
    birefnet_model: str = "auto",
) -> np.ndarray:
    m = np.clip(raw_mask.astype(np.float32), 0.0, 1.0)
    has_signal = float(m.max()) > 1e-4
    if not has_signal:
        return (1.0 - m) if invert_mask else m

    if edge_refine == "birefnet_fine_edges":
        # Clean islands/pinholes before BiRefNet outer-outline fusion, then apply grow/shrink
        m_bin = (m >= float(threshold)).astype(np.float32)
        if min_island_area > 0:
            m_bin = _remove_small_islands(m_bin, int(min_island_area))
        if fill_pinholes_px > 0:
            m_bin = _fill_small_pinholes(m_bin, int(fill_pinholes_px))
        m_fine = _apply_birefnet_fine_edges(rgb_u8, m_bin, model_choice=birefnet_model)
        if edge_grow_px != 0:
            r = abs(int(edge_grow_px))
            k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1))
            if edge_grow_px > 0:
                moved = cv2.dilate(m_bin, k, iterations=1)
                m = np.maximum(moved, m_fine)
            else:
                moved = cv2.erode(m_bin, k, iterations=1)
                m = np.minimum(moved, m_fine)
        else:
            m = m_fine
        if sec_binarize:
            m = (m >= float(threshold)).astype(np.float32)
    else:
        if edge_grow_px != 0:
            r = abs(int(edge_grow_px))
            k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1))
            if edge_grow_px > 0:
                m = cv2.dilate(m, k, iterations=1)
            else:
                m = cv2.erode(m, k, iterations=1)

        if edge_refine in ("guided_snap", "guided_thin_snap"):
            m = _apply_guided_edge_refine(rgb_u8, m, edge_refine)
            if min_island_area > 0 or fill_pinholes_px > 0:
                m_bin = (m >= float(threshold)).astype(np.float32)
                orig_bin = m_bin.copy()
                if min_island_area > 0:
                    m_bin = _remove_small_islands(m_bin, int(min_island_area))
                if fill_pinholes_px > 0:
                    m_bin = _fill_small_pinholes(m_bin, int(fill_pinholes_px))
                if sec_binarize:
                    m = m_bin
                else:
                    # Keep fractional guided alpha; zero removed islands & fill plugged pinholes
                    removed = (orig_bin > 0.5) & (m_bin <= 0.5)
                    plugged = (orig_bin <= 0.5) & (m_bin > 0.5)
                    m = m.copy()
                    m[removed] = 0.0
                    m[plugged] = 1.0
            elif sec_binarize:
                m = (m >= float(threshold)).astype(np.float32)
        elif sec_binarize or edge_refine != "none" or min_island_area > 0 or fill_pinholes_px > 0:
            m_bin = (m >= float(threshold)).astype(np.float32)
            if edge_refine == "grabcut_snap":
                m_bin = _grabcut_edge_snap(rgb_u8, m_bin)
            elif edge_refine == "smooth_edges":
                k3 = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
                u8 = (m_bin > 0.5).astype(np.uint8)
                u8 = cv2.morphologyEx(u8, cv2.MORPH_CLOSE, k3)
                u8 = cv2.morphologyEx(u8, cv2.MORPH_OPEN, k3)
                # Mild Gaussian re-threshold smooths stair-step mouse jaggies
                blur = cv2.GaussianBlur(u8.astype(np.float32), (5, 5), 1.0)
                m_bin = (blur >= 0.5).astype(np.float32)

            if min_island_area > 0:
                m_bin = _remove_small_islands(m_bin, int(min_island_area))
            if fill_pinholes_px > 0:
                m_bin = _fill_small_pinholes(m_bin, int(fill_pinholes_px))
            m = m_bin if sec_binarize else np.where(m_bin > 0.5, np.maximum(m, float(threshold)), 0.0).astype(np.float32)

    if feather_px > 0:
        ksize = int(feather_px) * 2 + 1
        m = cv2.GaussianBlur(m, (ksize, ksize), 0.0)

    if invert_mask:
        m = 1.0 - m

    return np.clip(m.astype(np.float32), 0.0, 1.0)


def _decontaminate_fg_rgb(orig_f32: np.ndarray, alpha_f32: np.ndarray) -> np.ndarray:
    """Two-pass foreground color estimation for semi-transparent edges (removes background fringe)."""
    a = np.clip(alpha_f32.astype(np.float32), 0.0, 1.0)
    # Skip cost if mask is purely binary
    if not np.any((a > 0.02) & (a < 0.98)):
        return orig_f32
    h, w = a.shape
    scale = max(h, w) / 1440.0
    fg = orig_f32.astype(np.float32, copy=True)
    bg = orig_f32.astype(np.float32, copy=True)
    a3 = a[:, :, None]
    inv_a3 = 1.0 - a3

    for base_r in (48, 5):
        r = max(1, int(round(base_r * scale)))
        if r > 12:
            sh = max(16, h // 4)
            sw = max(16, w // 4)
            sr = max(1, r // 4)
            a_s = cv2.resize(a, (sw, sh), interpolation=cv2.INTER_AREA)
            fg_s = cv2.resize(fg, (sw, sh), interpolation=cv2.INTER_AREA)
            bg_s = cv2.resize(bg, (sw, sh), interpolation=cv2.INTER_AREA)
            w_a = _box_mean(a_s, sr)[:, :, None]
            nf_s = _box_mean(fg_s * a_s[:, :, None], sr) / (w_a + 1e-5)
            nb_s = _box_mean(bg_s * (1.0 - a_s[:, :, None]), sr) / ((1.0 - w_a) + 1e-5)
            near_fg = cv2.resize(nf_s, (w, h), interpolation=cv2.INTER_LINEAR)
            near_bg = cv2.resize(nb_s, (w, h), interpolation=cv2.INTER_LINEAR)
        else:
            w_a = _box_mean(a, r)[:, :, None]
            near_fg = _box_mean(fg * a3, r) / (w_a + 1e-5)
            near_bg = _box_mean(bg * inv_a3, r) / ((1.0 - w_a) + 1e-5)
        fg = np.clip(near_fg + a3 * (orig_f32 - a3 * near_fg - inv_a3 * near_bg), 0.0, 1.0)
        bg = np.clip(near_bg, 0.0, 1.0)

    # Preserve exact untouched RGB in solid core
    solid = (a >= 0.99)[:, :, None]
    return np.where(solid, orig_f32, fg).astype(np.float32)


def _render_mask_overlay_frame(
    orig_f32: np.ndarray,
    mask_f32: np.ndarray,
    overlay_style: str,
    decontaminate: bool = False,
) -> np.ndarray:
    """Render selected frame with mask visually overlayed or embedded in RGBA alpha."""
    m = np.clip(mask_f32.astype(np.float32), 0.0, 1.0)
    if overlay_style == "rgba_embedded":
        rgb = _decontaminate_fg_rgb(orig_f32, m) if decontaminate else orig_f32
        return np.concatenate([rgb, m[:, :, None]], axis=-1).astype(np.float32)

    if overlay_style == "cutout_dim_bg":
        m3 = m[:, :, None]
        return np.clip(orig_f32 * (0.25 + 0.75 * m3), 0.0, 1.0).astype(np.float32)

    palette = {
        "red_tint": np.array([0.94, 0.27, 0.27], dtype=np.float32),
        "teal_tint": np.array([0.18, 0.83, 0.75], dtype=np.float32),
        "green_tint": np.array([0.29, 0.87, 0.50], dtype=np.float32),
        "contour_only": np.array([0.37, 0.92, 0.83], dtype=np.float32),
    }
    tint = palette.get(overlay_style, palette["red_tint"])

    out = orig_f32.copy()
    if overlay_style != "contour_only":
        alpha = (m * 0.52)[:, :, None]
        out = out * (1.0 - alpha) + tint[None, None, :] * alpha

    # Crisp 2px boundary contour along >0.5 edge so mask placement is unmistakably clear
    u8 = (m >= 0.5).astype(np.uint8)
    if u8.any() and not u8.all():
        k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
        edge = (cv2.dilate(u8, k, iterations=1) - cv2.erode(u8, k, iterations=1)) > 0
        out[edge] = tint

    return np.clip(out, 0.0, 1.0).astype(np.float32)


# ---------------------------------------------------------------------------
# Native ComfyUI SAM 3 (Click/Stroke/Text + Bidirectional Video) & BiRefNet
# ---------------------------------------------------------------------------

def _core_node(key: str):
    mappings = getattr(sys.modules.get("nodes"), "NODE_CLASS_MAPPINGS", None)
    return mappings.get(key) if isinstance(mappings, dict) else None


def _model_management():
    return sys.modules.get("comfy.model_management")


def _frame_digest(rgb_u8: np.ndarray) -> str:
    h, w = rgb_u8.shape[:2]
    # Fast subsample digest for caching single frames in memory
    sub = np.ascontiguousarray(rgb_u8[::2, ::2, :3])
    return f"{w}x{h}-{hashlib.blake2b(sub.tobytes(), digest_size=8).hexdigest()}"


def _list_bg_removal_models() -> list[str]:
    files = []
    if folder_paths is not None and BG_MODEL_FOLDER in getattr(folder_paths, "folder_names_and_paths", {}):
        try:
            files = list(folder_paths.get_filename_list(BG_MODEL_FOLDER))
        except Exception:
            files = []
    return ["auto", *files]


def _pick_bg_model_name(choice: str = "auto") -> str:
    files = _list_bg_removal_models()[1:]
    c = str(choice or "auto").strip()
    if c and c != "auto":
        if c in files:
            return c
        raise FileNotFoundError(
            f"Background-removal model '{c}' not found in ComfyUI/models/background_removal."
        )
    if BG_PREFERRED in files:
        return BG_PREFERRED
    if files:
        return files[0]
    raise FileNotFoundError(
        "No background-removal model found. Place birefnet.safetensors in "
        "ComfyUI/models/background_removal and press R in ComfyUI."
    )


def _load_bg_model(choice: str = "auto"):
    loader = _core_node("LoadBackgroundRemovalModel")
    rem = _core_node("RemoveBackground")
    if loader is None or rem is None or not hasattr(loader, "execute"):
        raise RuntimeError(
            "BiRefNet Fine Edges / Subject Pick requires ComfyUI 0.21+ with built-in "
            "LoadBackgroundRemovalModel and RemoveBackground nodes."
        )
    name = _pick_bg_model_name(choice)
    path = folder_paths.get_full_path(BG_MODEL_FOLDER, name) if folder_paths is not None else None
    if not path or not os.path.isfile(path):
        raise FileNotFoundError(f"Could not locate {name} inside models/{BG_MODEL_FOLDER}.")
    stamp = (path, os.path.getmtime(path), os.path.getsize(path))
    kept = _BG_MODEL_CACHE.get(name)
    if kept is not None and kept[0] == stamp:
        _BG_MODEL_CACHE.move_to_end(name)
        return kept[1], name
    model = loader.execute(bg_removal_name=name).result[0]
    _BG_MODEL_CACHE[name] = (stamp, model)
    while len(_BG_MODEL_CACHE) > BG_MODELS_KEPT:
        _BG_MODEL_CACHE.popitem(last=False)
    return model, name


def _get_birefnet_matte(rgb_u8: np.ndarray, model_choice: str = "auto") -> np.ndarray:
    """Return float32 (H, W) main-subject matte in [0, 1] using ComfyUI's native BiRefNet node."""
    model, name = _load_bg_model(model_choice)
    fkey = (name, _frame_digest(rgb_u8))
    cached = _BG_MATTE_CACHE.get(fkey)
    if cached is not None:
        _BG_MATTE_CACHE.move_to_end(fkey)
        return cached.astype(np.float32) / 255.0

    rem = _core_node("RemoveBackground")
    frame_t = torch.from_numpy((rgb_u8.astype(np.float32) / 255.0)[None, ...])
    ans = rem.execute(bg_removal_model=model, image=frame_t).result[0]
    matte = ans[0].detach().float().clamp(0.0, 1.0).cpu().numpy()
    h, w = rgb_u8.shape[:2]
    if matte.shape[0] != h or matte.shape[1] != w:
        matte = cv2.resize(matte, (w, h), interpolation=cv2.INTER_LINEAR)
    _BG_MATTE_CACHE[fkey] = np.clip(np.round(matte * 255.0), 0, 255).astype(np.uint8)
    while len(_BG_MATTE_CACHE) > BG_MATTES_KEPT:
        _BG_MATTE_CACHE.popitem(last=False)
    return np.clip(matte, 0.0, 1.0).astype(np.float32)


def _apply_birefnet_fine_edges(rgb_u8: np.ndarray, mask_bin: np.ndarray, model_choice: str = "auto") -> np.ndarray:
    """Boundary-aware BiRefNet fusion: replaces ONLY outer subject-vs-background
    edges (hair/fur/strands) while keeping interior splits & non-subject picks untouched."""
    picked = (mask_bin >= 0.5)
    if not picked.any() or picked.all():
        return mask_bin.astype(np.float32)

    matte = _get_birefnet_matte(rgb_u8, model_choice=model_choice)
    h, w = picked.shape
    max_side = max(h, w)
    scale = min(1.0, 1024.0 / float(max_side))
    sw = max(32, int(round(w * scale)))
    sh = max(32, int(round(h * scale)))

    if scale < 1.0:
        p_s = (cv2.resize(picked.astype(np.float32), (sw, sh), interpolation=cv2.INTER_AREA) >= 0.5).astype(np.uint8)
        m_s = cv2.resize(matte, (sw, sh), interpolation=cv2.INTER_AREA)
    else:
        p_s = picked.astype(np.uint8)
        m_s = matte

    if not p_s.any():
        return mask_bin.astype(np.float32)

    # Distance inside and outside the picked mask (at <= 1024 working resolution)
    d_in = cv2.distanceTransform(p_s, cv2.DIST_L2, 5)
    d_out = cv2.distanceTransform((1 - p_s).astype(np.uint8), cv2.DIST_L2, 5)

    inner_reach = 36.0
    outer_reach = 56.0
    core_d = 6.0
    look_r = 28

    in_core = (d_in > core_d).astype(np.float32)
    out_core = (d_out > core_d).astype(np.float32) + 0.15 * ((d_out > 0.0) & (d_out <= core_d)).astype(np.float32)

    in_w = _box_mean(in_core, look_r)
    in_m = _box_mean(m_s * in_core, look_r) / np.maximum(in_w, 1e-5)
    out_w = _box_mean(out_core, look_r)
    out_m = _box_mean(m_s * out_core, look_r) / np.maximum(out_w, 1e-5)

    # Edge pixels where pick is subject (in_m > 0.62) and outside is background (out_m < 0.28)
    along = ((d_in <= core_d + 2.0) & (d_out <= core_d + 2.0) & (in_w > 0.02) & (out_w > 0.01)).astype(np.float32)
    is_subj_edge = ((in_m > 0.62) & (out_m < 0.28)).astype(np.float32)
    is_bg_edge = ((in_m < 0.28) & (out_m > 0.62)).astype(np.float32)

    # Carry boundary votes smoothly across the inner/outer transition band
    w_subj = np.zeros((sh, sw), dtype=np.float32)
    w_bg = np.zeros((sh, sw), dtype=np.float32)
    found_mask = np.zeros((sh, sw), dtype=bool)
    for r in (6, 14, 28, 56):
        wt = _box_mean(along, r)
        fresh = (wt > 0.015) & (~found_mask)
        if fresh.any():
            vs = _box_mean(is_subj_edge * along, r) / np.maximum(wt, 1e-5)
            vb = _box_mean(is_bg_edge * along, r) / np.maximum(wt, 1e-5)
            w_subj[fresh] = vs[fresh]
            w_bg[fresh] = vb[fresh]
            found_mask |= fresh

    sure_subj = np.clip((w_subj - 0.30) * 2.5, 0.0, 1.0)
    sure_bg = np.clip((w_bg - 0.30) * 2.5, 0.0, 1.0)
    sure_subj = cv2.GaussianBlur(sure_subj, (7, 7), 0.0)
    sure_bg = cv2.GaussianBlur(sure_bg, (7, 7), 0.0)

    fade_in = np.clip((inner_reach - d_in) / (inner_reach * 0.40), 0.0, 1.0)
    fade_out = np.clip((outer_reach - d_out) / (outer_reach * 0.40), 0.0, 1.0)

    # Inside: refine subject edges AND remove small enclosed background pockets between hair strands
    # Outside: extend strands only along confirmed subject-vs-background outline
    blend_in = fade_in * np.maximum(sure_subj, sure_bg)
    blend_out = fade_out * np.maximum(sure_subj, sure_bg)
    is_turned = (sure_bg > sure_subj).astype(np.float32)

    # Interior pockets of background inside a mostly-subject pick (hair gaps)
    pick_mean_matte = float(m_s[p_s > 0].mean()) if (p_s > 0).any() else 0.0
    if pick_mean_matte > 0.72:
        pockets = ((p_s > 0) & (m_s < 0.25)).astype(np.uint8)
        if pockets.any():
            n_lbl, lbls, stats, _ = cv2.connectedComponentsWithStats(pockets, connectivity=8)
            max_pocket = int(0.008 * sh * sw)
            pk_mask = np.zeros_like(pockets)
            for li in range(1, n_lbl):
                if int(stats[li, cv2.CC_STAT_AREA]) <= max_pocket:
                    pk_mask[lbls == li] = 1
            if pk_mask.any():
                k_pk = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9))
                pk_dil = cv2.dilate(pk_mask, k_pk, iterations=1).astype(np.float32)
                blend_in = np.maximum(blend_in, pk_dil)
                is_turned = np.where(pk_dil > 0.5, 0.0, is_turned)

    if scale < 1.0:
        blend_in = cv2.resize(blend_in, (w, h), interpolation=cv2.INTER_LINEAR)
        blend_out = cv2.resize(blend_out, (w, h), interpolation=cv2.INTER_LINEAR)
        is_turned = cv2.resize(is_turned, (w, h), interpolation=cv2.INTER_NEAREST)

    firm_matte = np.clip((matte - 0.04) / 0.92, 0.0, 1.0)
    target = np.where(is_turned > 0.5, 1.0 - firm_matte, firm_matte)
    blend = np.where(picked, blend_in, blend_out)
    plain = picked.astype(np.float32)
    alpha = np.clip(plain + blend * (target - plain), 0.0, 1.0)

    # Keep only outer strands connected to the original pick (drop isolated specks)
    support = (picked | (alpha > 0.08)).astype(np.uint8)
    n_c, lbl_c = cv2.connectedComponents(support, connectivity=8)
    if n_c > 1:
        touching = np.unique(lbl_c[picked])
        touching = touching[touching > 0]
        keep_cc = np.isin(lbl_c, touching)
        alpha = np.where(keep_cc, alpha, 0.0).astype(np.float32)

    # Safety guard: if BiRefNet erased >40% of the user's pick (e.g. non-subject object), preserve original
    if float((alpha * plain).sum()) < 0.60 * float(plain.sum()):
        return mask_bin.astype(np.float32)
    return np.clip(alpha, 0.0, 1.0).astype(np.float32)


def _find_sam3_checkpoint() -> Optional[str]:
    if folder_paths is None:
        return None
    try:
        ckpts = list(folder_paths.get_filename_list("checkpoints"))
    except Exception:
        return None
    sam3s = [c for c in ckpts if "sam3" in c.lower()]
    if not sam3s:
        return None
    for preferred in ("sam3.1_multiplex_fp16.safetensors", "sam3.1", "multiplex"):
        for c in sam3s:
            if preferred in c.lower():
                return c
    return sam3s[0]


def _resolve_sam3_models(
    node_id: str,
    wired_model=None,
    wired_clip=None,
    need_clip: bool = False,
    allow_autoload: bool = True,
):
    """Resolve SAM 3 (model, clip): wired inputs > cached node refs > global wired > lazy checkpoint load."""
    model = wired_model
    clip = wired_clip

    c = _LIVE_NODE_CACHE.get(node_id)
    if c is not None:
        if model is None:
            model = c.get("sam3_model")
        if clip is None:
            clip = c.get("sam3_clip")

    gw = _GLOBAL_SAM3_CACHE.get("wired")
    if gw is not None:
        if model is None:
            model = gw.get("model")
        if clip is None:
            clip = gw.get("clip")

    if model is not None and (not need_clip or clip is not None):
        return model, clip

    if allow_autoload:
        auto = _GLOBAL_SAM3_CACHE.get("auto")
        if auto is not None:
            if model is None:
                model = auto.get("model")
            if clip is None:
                clip = auto.get("clip")
            if model is not None and (not need_clip or clip is not None):
                return model, clip

        ckpt = _find_sam3_checkpoint()
        loader = _core_node("CheckpointLoaderSimple")
        if ckpt is not None and loader is not None:
            loaded = loader().load_checkpoint(ckpt)
            auto_m, auto_c = loaded[0], loaded[1]
            _GLOBAL_SAM3_CACHE["auto"] = {"model": auto_m, "clip": auto_c, "ckpt": ckpt}
            if model is None:
                model = auto_m
            if clip is None:
                clip = auto_c

    if model is None:
        raise RuntimeError(
            "SAM 3 model unavailable. Wire sam3_model (and sam3_clip for text search) "
            "from Load Checkpoint (sam3.1_multiplex_fp16.safetensors), or place a SAM 3 "
            "checkpoint in ComfyUI/models/checkpoints."
        )
    if need_clip and clip is None:
        raise RuntimeError(
            "SAM 3 CLIP text reader unavailable. Wire sam3_clip from the same Load Checkpoint "
            "as sam3_model to use Text Find."
        )
    return model, clip


def _free_ai_vram(sam3_model=None, sam3_clip=None) -> list[str]:
    """Unload ONLY SAM 3 (+ CLIP) and BiRefNet models from VRAM via ComfyUI's model_management."""
    freed = []
    mm = _model_management()
    unload = getattr(mm, "unload_model_and_clones", None) if mm is not None else None
    _SAM3_VISION_CACHE.clear()

    if unload is None:
        return freed

    seen_ids = set()

    def _try_unload(patcher, label: str):
        if patcher is None or id(patcher) in seen_ids:
            return
        seen_ids.add(id(patcher))
        try:
            unload(patcher)
            freed.append(label)
        except Exception:
            pass

    _try_unload(sam3_model, "sam3_model")
    _try_unload(getattr(sam3_clip, "patcher", None), "sam3_clip")

    for bucket in ("wired", "auto"):
        entry = _GLOBAL_SAM3_CACHE.get(bucket)
        if entry:
            _try_unload(entry.get("model"), f"sam3_{bucket}")
            _try_unload(getattr(entry.get("clip"), "patcher", None), f"sam3_clip_{bucket}")

    for name, (_, bg_model) in list(_BG_MODEL_CACHE.items()):
        _try_unload(getattr(bg_model, "patcher", None), f"bg:{name}")

    try:
        freed.extend(free_scene_detect_vram())
    except Exception:
        pass

    return freed


@contextlib.contextmanager
def _sam3_vision_cached(sam3_model, frame_key: str):
    """Cache SAM 3's vision_backbone forward output across rapid clicks/text queries on the same frame."""
    try:
        reader = sam3_model.model.diffusion_model.detector.backbone["vision_backbone"]
        plain = reader.forward
        had_own = "forward" in vars(reader)
        own = vars(reader).get("forward")
    except Exception:
        yield False
        return

    model_tok = id(getattr(sam3_model, "model", sam3_model))

    def cached_forward(images, *args, **kwargs):
        try:
            k = (
                model_tok,
                frame_key,
                tuple(images.shape),
                str(images.dtype),
                str(images.device),
                args,
                tuple(sorted(kwargs.items())),
            )
            hit = _SAM3_VISION_CACHE.get(k)
            if hit is not None and hit[0].shape == images.shape and hit[0].device == images.device and bool(torch.equal(hit[0], images)):
                _SAM3_VISION_CACHE.move_to_end(k)
                return hit[1]
        except Exception:
            return plain(images, *args, **kwargs)

        ans = plain(images, *args, **kwargs)
        try:
            _SAM3_VISION_CACHE[k] = (images.detach(), ans)
            while len(_SAM3_VISION_CACHE) > SAM3_VISION_KEPT:
                _SAM3_VISION_CACHE.popitem(last=False)
        except Exception:
            pass
        return ans

    try:
        reader.forward = cached_forward
    except Exception:
        yield False
        return
    try:
        yield True
    finally:
        try:
            if had_own:
                reader.forward = own
            else:
                del reader.forward
        except Exception:
            pass


def _expand_sam3_text(prompt: str, limit: int = SAM3_MATCHES_MAX) -> str:
    """Append :N per comma-separated phrase so SAM 3 returns all matching instances, not just one."""
    parts = []
    cleaned = " ".join(str(prompt or "").split())[:240]
    for raw_part in cleaned.replace("(", "").replace(")", "").split(","):
        part = raw_part.strip()
        if not part:
            continue
        head, colon, tail = part.rpartition(":")
        if colon and head.strip() and tail.strip().replace(".", "", 1).isdigit():
            parts.append(f"{head.strip()}:{tail.strip()}")
        else:
            parts.append(f"{part.rstrip(':').strip()}:{int(limit)}")
    return ", ".join(parts)


def _sam3_encode_text(sam3_clip, expanded_text: str):
    encoder = _core_node("CLIPTextEncode")
    if encoder is None:
        raise RuntimeError("CLIPTextEncode node is missing in ComfyUI.")
    key = (id(getattr(sam3_clip, "cond_stage_model", sam3_clip)), expanded_text)
    cached = _SAM3_WORD_CACHE.get(key)
    if cached is not None:
        _SAM3_WORD_CACHE.move_to_end(key)
        return cached
    cond = encoder().encode(sam3_clip, expanded_text)[0]
    _SAM3_WORD_CACHE[key] = cond
    while len(_SAM3_WORD_CACHE) > SAM3_WORDS_KEPT:
        _SAM3_WORD_CACHE.popitem(last=False)
    return cond


def _prepare_sam3_work_frame(rgb_u8: np.ndarray) -> Tuple[torch.Tensor, float, float, int, int]:
    """Downscale frames > 2048px long side for fast, low-VRAM SAM 3 detection."""
    h, w = rgb_u8.shape[:2]
    long_side = max(h, w)
    if long_side <= SAM3_WORK_SIDE:
        t = torch.from_numpy((rgb_u8.astype(np.float32) / 255.0)[None, ...])
        return t, 1.0, 1.0, w, h
    s = SAM3_WORK_SIDE / float(long_side)
    ww = max(32, int(round(w * s)))
    wh = max(32, int(round(h * s)))
    small = cv2.resize(rgb_u8, (ww, wh), interpolation=cv2.INTER_AREA)
    t = torch.from_numpy((small.astype(np.float32) / 255.0)[None, ...])
    return t, ww / float(w), wh / float(h), ww, wh


def _sample_polyline(pts: list[Tuple[float, float]], count: int) -> list[Tuple[float, float]]:
    if len(pts) <= 1 or count <= 1:
        return [pts[len(pts) // 2]] if pts else []
    dists = [0.0]
    for i in range(1, len(pts)):
        dx = pts[i][0] - pts[i - 1][0]
        dy = pts[i][1] - pts[i - 1][1]
        dists.append(dists[-1] + float(np.hypot(dx, dy)))
    total = dists[-1]
    if total <= 1e-4:
        return [pts[0]]
    # Sample evenly inside [0.15, 0.85] so endpoints don't slip off the object border
    fracs = np.linspace(0.15, 0.85, count) if count > 1 else [0.5]
    out = []
    for f in fracs:
        target = f * total
        idx = int(np.searchsorted(dists, target, side="right")) - 1
        idx = max(0, min(idx, len(pts) - 2))
        seg_len = max(1e-6, dists[idx + 1] - dists[idx])
        u = np.clip((target - dists[idx]) / seg_len, 0.0, 1.0)
        x = pts[idx][0] + u * (pts[idx + 1][0] - pts[idx][0])
        y = pts[idx][1] + u * (pts[idx + 1][1] - pts[idx][1])
        out.append((float(x), float(y)))
    return out


def _keep_touching_components(mask_u8: np.ndarray, touch_pts: list[Tuple[float, float]], pad_r: int = 8) -> np.ndarray:
    if not mask_u8.any() or not touch_pts:
        return mask_u8
    h, w = mask_u8.shape
    probe = np.zeros((h, w), dtype=np.uint8)
    for i, (x, y) in enumerate(touch_pts):
        pt = (int(np.clip(round(x), 0, w - 1)), int(np.clip(round(y), 0, h - 1)))
        cv2.circle(probe, pt, max(2, pad_r), 1, -1)
        if i > 0:
            prev = (int(np.clip(round(touch_pts[i - 1][0]), 0, w - 1)), int(np.clip(round(touch_pts[i - 1][1]), 0, h - 1)))
            cv2.line(probe, prev, pt, 1, max(3, pad_r))
    n_lbl, lbls, stats, _ = cv2.connectedComponentsWithStats((mask_u8 > 0).astype(np.uint8), connectivity=8)
    if n_lbl <= 1:
        return mask_u8
    hit = np.unique(lbls[probe > 0])
    hit = hit[hit > 0]
    if len(hit) == 0:
        return mask_u8
    keep = np.isin(lbls, hit).astype(np.uint8) * 255
    return keep


def _sam3_segment_points(
    sam3_model,
    rgb_u8: np.ndarray,
    pos_pts: list[Tuple[float, float]],
    neg_pts: Optional[list[Tuple[float, float]]] = None,
    stroke_mode: bool = False,
) -> np.ndarray:
    """Run ComfyUI's native SAM3_Detect for click or smart 2/4-pt stroke segmentation."""
    detector = _core_node("SAM3_Detect")
    if detector is None or not hasattr(detector, "execute"):
        raise RuntimeError("ComfyUI built-in SAM3_Detect node not found (requires ComfyUI 0.20+).")

    h, w = rgb_u8.shape[:2]
    frame_t, sx, sy, ww, wh = _prepare_sam3_work_frame(rgb_u8)
    fkey = _frame_digest(rgb_u8)

    def _run_pts(p_list, n_list=None):
        p_json = json.dumps([{"x": int(np.clip(round(x * sx), 0, ww - 1)), "y": int(np.clip(round(y * sy), 0, wh - 1))} for (x, y) in p_list])
        n_json = (
            json.dumps([{"x": int(np.clip(round(x * sx), 0, ww - 1)), "y": int(np.clip(round(y * sy), 0, wh - 1))} for (x, y) in n_list])
            if n_list
            else None
        )
        out = detector.execute(
            model=sam3_model,
            image=frame_t,
            positive_coords=p_json,
            negative_coords=n_json,
            threshold=0.5,
            refine_iterations=SAM3_REFINE_PASSES,
            individual_masks=False,
        )
        m = (out.result[0][0] > 0.5).detach().cpu().numpy().astype(np.uint8) * 255
        return m

    with _sam3_vision_cached(sam3_model, fkey):
        if stroke_mode and len(pos_pts) >= 2:
            # Compute stroke length relative to image size
            arc = sum(float(np.hypot(pos_pts[i][0] - pos_pts[i - 1][0], pos_pts[i][1] - pos_pts[i - 1][1])) for i in range(1, len(pos_pts)))
            pts_2 = _sample_polyline(pos_pts, 2)
            m2 = _run_pts(pts_2, neg_pts)
            if arc >= 0.05 * max(w, h):
                pts_4 = _sample_polyline(pos_pts, 4)
                m4 = _run_pts(pts_4, neg_pts)
                # Prefer 2-point mask if it covers >=60% of sampled stroke and 4-point bloated >=2x
                stroke_work = [(x * sx, y * sy) for (x, y) in pos_pts]
                s_samples = _sample_polyline(stroke_work, 12)
                cov2 = sum(1 for (x, y) in s_samples if m2[int(np.clip(y, 0, wh - 1)), int(np.clip(x, 0, ww - 1))] > 0) / max(1, len(s_samples))
                a2 = int((m2 > 0).sum())
                a4 = int((m4 > 0).sum())
                chosen = m2 if (a2 > 0 and cov2 >= 0.60 and a4 >= 2.0 * a2) else (m4 if a4 > 0 else m2)
            else:
                chosen = m2
            stroke_work = [(x * sx, y * sy) for (x, y) in pos_pts]
            chosen = _keep_touching_components(chosen, stroke_work, pad_r=max(4, int(round(min(ww, wh) * 0.008))))
        else:
            chosen = _run_pts(pos_pts, neg_pts)
            if pos_pts and not neg_pts:
                work_pts = [(x * sx, y * sy) for (x, y) in pos_pts]
                chosen = _keep_touching_components(chosen, work_pts, pad_r=max(4, int(round(min(ww, wh) * 0.008))))

    if ww != w or wh != h:
        chosen = cv2.resize(chosen, (w, h), interpolation=cv2.INTER_LINEAR)
        chosen = (chosen >= 128).astype(np.uint8) * 255
    return chosen


def _sam3_segment_text(
    sam3_model,
    sam3_clip,
    rgb_u8: np.ndarray,
    prompt: str,
    threshold: float = 0.65,
    pick_mode: str = "all",
) -> Tuple[np.ndarray, int, float]:
    """Run ComfyUI's native SAM3_Detect with text conditioning. Returns (mask_u8, count, best_score)."""
    detector = _core_node("SAM3_Detect")
    if detector is None or not hasattr(detector, "execute"):
        raise RuntimeError("ComfyUI built-in SAM3_Detect node not found (requires ComfyUI 0.20+).")

    expanded = _expand_sam3_text(prompt)
    if not expanded:
        return np.zeros(rgb_u8.shape[:2], dtype=np.uint8), 0, 0.0

    h, w = rgb_u8.shape[:2]
    frame_t, _, _, ww, wh = _prepare_sam3_work_frame(rgb_u8)
    fkey = _frame_digest(rgb_u8)
    cond = _sam3_encode_text(sam3_clip, expanded)

    with _sam3_vision_cached(sam3_model, fkey):
        out = detector.execute(
            model=sam3_model,
            image=frame_t,
            conditioning=cond,
            threshold=float(np.clip(threshold, 0.05, 0.95)),
            refine_iterations=SAM3_REFINE_PASSES,
            individual_masks=True,
        )

    masks_t, boxes = out.result[0], out.result[1]
    frame_boxes = boxes[0] if boxes else []
    count = len(frame_boxes)
    best_score = max((float(b.get("score", 0.0)) for b in frame_boxes), default=0.0)

    if count == 0 or masks_t.shape[0] == 0:
        return np.zeros((h, w), dtype=np.uint8), 0, 0.0

    m_f = masks_t.detach().float().clamp(0.0, 1.0).cpu()
    if str(pick_mode) == "largest" and m_f.shape[0] > 1:
        areas = m_f.flatten(1).sum(dim=1)
        picked = m_f[int(areas.argmax())]
    else:
        picked = m_f.amax(dim=0)

    mask_u8 = (picked.numpy() >= 0.5).astype(np.uint8) * 255
    if ww != w or wh != h:
        mask_u8 = cv2.resize(mask_u8, (w, h), interpolation=cv2.INTER_LINEAR)
        mask_u8 = (mask_u8 >= 128).astype(np.uint8) * 255
    return mask_u8, int(count), float(best_score)


def _parse_keyframe_masks(raw_json: str) -> dict[int, str]:
    """Parse JSON object {'0': 'fme_...png', '75': 'fme_...png'} into {int: str}."""
    s = str(raw_json or "").strip()
    if not s:
        return {}
    try:
        data = json.loads(s)
    except Exception:
        return {}
    if not isinstance(data, dict):
        return {}
    out: dict[int, str] = {}
    for k, v in data.items():
        try:
            fi = int(str(k).strip())
        except Exception:
            continue
        fn = str(v or "").strip()
        if fi >= 0 and fn:
            out[fi] = fn
    return out


def _extract_sam3_video_text_prompts(sam3_clip, prompt_str: str, device, dtype):
    """Build [(emb, attn_mask), ...] matching ComfyUI core SAM3_VideoTrack."""
    clean = " ".join(str(prompt_str or "").split())[:240]
    if not clean:
        return None
    cond = _sam3_encode_text(sam3_clip, clean)
    cond_meta = cond[0][1]
    multi = cond_meta.get("sam3_multi_cond")
    prompts = []
    if multi is not None:
        for entry in multi:
            emb = entry["cond"].to(device=device, dtype=dtype)
            mask = entry["attention_mask"].to(device) if entry["attention_mask"] is not None else None
            if mask is None:
                mask = torch.ones(emb.shape[0], emb.shape[1], dtype=torch.int64, device=device)
            prompts.append((emb, mask))
    else:
        emb = cond[0][0].to(device=device, dtype=dtype)
        mask = cond_meta.get("attention_mask")
        if mask is not None:
            mask = mask.to(device)
        else:
            mask = torch.ones(emb.shape[0], emb.shape[1], dtype=torch.int64, device=device)
        prompts.append((emb, mask))
    return prompts if prompts else None


ID_PALETTE_RGB = [
    (45, 212, 191),   # 0 Cyan
    (251, 146, 60),   # 1 Orange
    (163, 230, 53),   # 2 Lime
    (232, 121, 249),  # 3 Magenta
    (250, 204, 21),   # 4 Yellow
    (56, 189, 248),   # 5 Sky
    (248, 113, 113),  # 6 Coral
    (167, 139, 250),  # 7 Violet
    (52, 211, 153),   # 8 Mint
    (244, 114, 182),  # 9 Pink
    (129, 140, 248),  # 10 Indigo
    (253, 186, 116),  # 11 Peach
]


def _pack_mask_seq(seq_f32: np.ndarray) -> np.ndarray:
    """Bit-pack (T, H, W) float mask into compact uint8 array (8x RAM reduction)."""
    t = int(seq_f32.shape[0])
    bits = (seq_f32 >= 0.5).reshape(t, -1)
    return np.packbits(bits, axis=1)


def _unpack_mask_frame(packed_2d: np.ndarray, t: int, h: int, w: int) -> np.ndarray:
    """Unpack single frame t from bit-packed (T, ceil(H*W/8)) -> (H, W) float32."""
    ti = max(0, min(int(t), int(packed_2d.shape[0]) - 1))
    unp = np.unpackbits(packed_2d[ti], count=h * w)
    return unp.reshape(h, w).astype(np.float32)


def _unpack_mask_seq(packed_2d: np.ndarray, h: int, w: int) -> np.ndarray:
    """Unpack full bit-packed sequence -> (T, H, W) float32."""
    t = int(packed_2d.shape[0])
    unp = np.unpackbits(packed_2d, axis=1)[:, : h * w]
    return unp.reshape(t, h, w).astype(np.float32)


def _parse_empty_frames(raw_str: str, total_frames: int) -> set[int]:
    """Parse comma-separated empty/stop frame indices and ranges (e.g. '28, 65' or '28-65')."""
    out: set[int] = set()
    s = str(raw_str or "").strip()
    if not s:
        return out
    for tok in re.split(r"[\s,;]+", s):
        if not tok:
            continue
        if "-" in tok:
            parts = tok.split("-", 1)
            try:
                a = max(0, int(parts[0].strip()))
                b = min(total_frames - 1, int(parts[1].strip()))
                if a <= b:
                    out.update(range(a, b + 1))
            except Exception:
                continue
        else:
            try:
                v = int(tok)
                if 0 <= v < total_frames:
                    out.add(v)
            except Exception:
                continue
    return out


def _parse_id_filter(raw_str: str, num_objects: int) -> list[int]:
    """Parse object ID selection string ('' or 'all' -> all; 'none' -> []; '0,1,3' -> subset).
    Falls back safely to all objects if saved IDs are stale/out-of-range after re-tracking."""
    s = str(raw_str or "").strip().lower()
    if not s or s == "all" or s == "*":
        return list(range(num_objects))
    if s == "none":
        return []
    seen = set()
    out = []
    for tok in re.split(r"[\s,;]+", s):
        if not tok:
            continue
        try:
            idx = int(tok)
        except Exception:
            continue
        if 0 <= idx < num_objects and idx not in seen:
            seen.add(idx)
            out.append(idx)
    if not out and num_objects > 0:
        return list(range(num_objects))
    return out


def _apply_temporal_smooth(seq_f32: np.ndarray, radius: int, binarize: bool) -> np.ndarray:
    """Zero-VRAM temporal median/hysteresis anti-flicker filter across (T, H, W)."""
    r = max(0, min(int(radius), 5))
    t_len = int(seq_f32.shape[0])
    if r <= 0 or t_len < 3:
        return seq_f32
    out = np.empty_like(seq_f32, dtype=np.float32)
    for t in range(t_len):
        t0 = max(0, t - r)
        t1 = min(t_len, t + r + 1)
        win = seq_f32[t0:t1]
        med = np.median(win, axis=0)
        if binarize:
            out[t] = (med >= 0.5).astype(np.float32)
        else:
            avg = win.mean(axis=0)
            out[t] = np.clip(0.65 * med + 0.35 * avg, 0.0, 1.0)
    return out


def _compute_best_sharpest_frame(frames_u8: np.ndarray, max_scan: int = 160) -> dict:
    """Rank video frames by Laplacian focus sharpness + low motion blur to pick best anchor frame."""
    total = int(frames_u8.shape[0])
    if total <= 1:
        return {"best_frame": 0, "score": 1.0, "top_frames": [0], "frame_count": total}

    step = max(1, int(np.ceil(total / float(max_scan))))
    indices = list(range(0, total, step))
    if indices[-1] != total - 1:
        indices.append(total - 1)

    sharp_vals = []
    grays = []
    for idx in indices:
        rgb = frames_u8[idx]
        h, w = rgb.shape[:2]
        scale = min(1.0, 360.0 / float(max(h, w)))
        if scale < 1.0:
            small = cv2.resize(rgb, (max(32, int(round(w * scale))), max(32, int(round(h * scale)))), interpolation=cv2.INTER_AREA)
        else:
            small = rgb
        gray = cv2.cvtColor(small, cv2.COLOR_RGB2GRAY)
        grays.append(gray)
        lap = cv2.Laplacian(gray, cv2.CV_32F)
        sharp_vals.append(float(lap.var()))

    motion_vals = []
    for i in range(len(grays)):
        diffs = []
        if i > 0:
            diffs.append(float(np.mean(np.abs(grays[i].astype(np.float32) - grays[i - 1].astype(np.float32)))))
        if i + 1 < len(grays):
            diffs.append(float(np.mean(np.abs(grays[i + 1].astype(np.float32) - grays[i].astype(np.float32)))))
        motion_vals.append(float(np.mean(diffs)) if diffs else 0.0)

    s_arr = np.array(sharp_vals, dtype=np.float32)
    m_arr = np.array(motion_vals, dtype=np.float32)
    s_norm = (s_arr - s_arr.min()) / max(1e-5, float(s_arr.max() - s_arr.min()))
    m_norm = 1.0 - ((m_arr - m_arr.min()) / max(1e-5, float(m_arr.max() - m_arr.min())))
    scores = 0.65 * s_norm + 0.35 * m_norm

    order = np.argsort(-scores)
    best_i = int(order[0])
    top = [int(indices[int(k)]) for k in order[:5]]
    return {
        "best_frame": int(indices[best_i]),
        "score": round(float(scores[best_i]), 3),
        "top_frames": top,
        "frame_count": total,
    }


def _render_id_preview_frame(
    orig_f32: np.ndarray,
    obj_masks: list[Tuple[int, np.ndarray]],
    exclude_mask: Optional[np.ndarray] = None,
) -> np.ndarray:
    """Render color-coded multi-object preview with bold ID 0 / ID 1 / ID 2 badges at centroids."""
    out = orig_f32.copy()
    h, w = out.shape[:2]

    for oid, m_f32 in obj_masks:
        if float(m_f32.max()) <= 1e-4:
            continue
        col_u8 = ID_PALETTE_RGB[oid % len(ID_PALETTE_RGB)]
        col = np.array([col_u8[0] / 255.0, col_u8[1] / 255.0, col_u8[2] / 255.0], dtype=np.float32)
        alpha = (m_f32 * 0.48)[:, :, None]
        out = out * (1.0 - alpha) + col[None, None, :] * alpha

    if exclude_mask is not None and float(exclude_mask.max()) > 1e-4:
        red = np.array([0.85, 0.15, 0.18], dtype=np.float32)
        alpha = (exclude_mask * 0.35)[:, :, None]
        out = out * (1.0 - alpha) + red[None, None, :] * alpha

    out_u8 = np.clip(out * 255.0, 0, 255).astype(np.uint8)
    font_scale = max(0.55, min(1.3, min(h, w) / 720.0))
    thick = max(1, int(round(font_scale * 2.2)))

    for oid, m_f32 in obj_masks:
        ys, xs = np.where(m_f32 >= 0.5)
        if len(ys) < 12:
            continue
        cx, cy = int(round(float(xs.mean()))), int(round(float(ys.mean())))
        col_u8 = ID_PALETTE_RGB[oid % len(ID_PALETTE_RGB)]
        label = f"ID {oid}"
        (tw, th), _ = cv2.getTextSize(label, cv2.FONT_HERSHEY_SIMPLEX, font_scale, thick)
        bx0 = max(2, min(w - tw - 12, cx - tw // 2 - 5))
        by0 = max(th + 8, min(h - 6, cy + th // 2))
        cv2.rectangle(out_u8, (bx0, by0 - th - 6), (bx0 + tw + 10, by0 + 4), (10, 18, 22), -1)
        cv2.rectangle(out_u8, (bx0, by0 - th - 6), (bx0 + tw + 10, by0 + 4), col_u8, 1, cv2.LINE_AA)
        cv2.putText(out_u8, label, (bx0 + 5, by0 - 1), cv2.FONT_HERSHEY_SIMPLEX, font_scale, col_u8, thick, cv2.LINE_AA)

    return out_u8.astype(np.float32) / 255.0


def _unpack_individual_sam3_masks(packed, n_frames: int, h: int, w: int) -> list[np.ndarray]:
    """Unpack each tracked object slot separately -> list of (N, H, W) float32 arrays."""
    from comfy.ldm.sam3.tracker import unpack_masks
    if packed is None or packed.shape[1] == 0:
        return []
    out = []
    for oi in range(int(packed.shape[1])):
        unp = unpack_masks(packed[:, oi]).unsqueeze(1).float()
        resized = F.interpolate(unp, size=(h, w), mode="bilinear", align_corners=False)[:, 0]
        arr = np.clip(resized.detach().cpu().numpy(), 0.0, 1.0).astype(np.float32)
        if float(arr.max()) > 0.25:
            out.append(arr)
    return out


def _compose_from_track_cache(
    cache_entry: dict,
    track_object_ids: str,
    keep_per_object: bool = True,
    need_exclude_array: bool = True,
) -> Tuple[np.ndarray, Optional[np.ndarray], list[Tuple[int, np.ndarray]]]:
    """Assemble combined positive mask (T, H, W), optional exclude mask (T, H, W), and optional
    per-object unpacked list from bit-packed _LIVE_TRACK_CACHE in milliseconds (zero SAM 3 re-run)."""
    t_len = int(cache_entry["frame_count"])
    h = int(cache_entry["height"])
    w = int(cache_entry["width"])
    objs = cache_entry.get("objects") or []
    wanted = set(_parse_id_filter(track_object_ids, len(objs)))

    pos = np.zeros((t_len, h, w), dtype=np.float32)
    selected_seqs: list[Tuple[int, np.ndarray]] = []
    for o in objs:
        oid = int(o["id"])
        if oid in wanted:
            seq = _unpack_mask_seq(o["packed"], h, w)
            np.maximum(pos, seq, out=pos)
            if keep_per_object:
                selected_seqs.append((oid, seq))
            else:
                del seq

    exc_packed = cache_entry.get("exclude_packed")
    if exc_packed is not None:
        exc = _unpack_mask_seq(exc_packed, h, w)
        np.subtract(pos, exc, out=pos)
        np.clip(pos, 0.0, 1.0, out=pos)
        if not need_exclude_array:
            del exc
            exc = None
    elif need_exclude_array:
        exc = np.zeros((t_len, h, w), dtype=np.float32)
    else:
        exc = None

    return pos, exc, selected_seqs


def _sam3_track_video_v3(
    sam3_model,
    images_bhwc: torch.Tensor,
    keyframe_seeds: list[Tuple[int, np.ndarray]],
    empty_frames_set: set[int],
    exclude_seeds: list[Tuple[int, np.ndarray]],
    sam3_clip=None,
    track_new_prompt: str = "",
    exclude_prompt: str = "",
    exclude_mode: str = "track_distractor_safe",
    track_det_threshold: float = 0.45,
    max_objects: int = 12,
    detect_interval: int = 2,
    track_sig: str = "",
) -> dict:
    """v3.0 Multi-Keyframe + Empty-Break Barrier + Per-Object ID + Safe Exclude-Layer SAM 3.1 Tracker."""
    import comfy.utils

    mm = _model_management()
    if mm is None:
        raise RuntimeError("comfy.model_management is unavailable.")

    total_frames, h, w = int(images_bhwc.shape[0]), int(images_bhwc.shape[1]), int(images_bhwc.shape[2])
    pos_prompt = " ".join(str(track_new_prompt or "").split())
    exc_prompt = " ".join(str(exclude_prompt or "").split())
    exc_mode_clean = "local_frames_only" if str(exclude_mode) == "local_frames_only" else "track_distractor_safe"

    valid_kfs = [
        (max(0, min(int(k), total_frames - 1)), m)
        for (k, m) in keyframe_seeds
        if m is not None and float(m.max()) > 1e-4
    ]
    valid_exc = [
        (max(0, min(int(k), total_frames - 1)), m)
        for (k, m) in exclude_seeds
        if m is not None and float(m.max()) > 1e-4
    ]

    empty_sorted = sorted(f for f in empty_frames_set if 0 <= f < total_frames)

    def _segment_bounds_for(k: int) -> Tuple[int, int]:
        # Clamp propagation strictly between neighboring Empty Break barriers
        lo = 0
        hi = total_frames - 1
        for ef in empty_sorted:
            if ef < k:
                lo = max(lo, ef + 1)
            elif ef > k:
                hi = min(hi, ef - 1)
                break
        return lo, hi

    if total_frames <= 1 or (not valid_kfs and not pos_prompt and not valid_exc and not exc_prompt):
        objs = []
        if valid_kfs:
            k0, m0 = valid_kfs[0]
            seq0 = m0[None, ...].astype(np.float32)
            objs.append({
                "id": 0,
                "label": f"KF F{k0}",
                "source": "keyframe",
                "packed": _pack_mask_seq(seq0),
                "frame_hits": 1,
            })
        exc_seq = valid_exc[0][1][None, ...].astype(np.float32) if valid_exc else None
        return {
            "sig": track_sig,
            "frame_count": total_frames,
            "width": w,
            "height": h,
            "objects": objs,
            "exclude_packed": _pack_mask_seq(exc_seq) if exc_seq is not None else None,
            "exclude_warnings": [],
        }

    mm.load_model_gpu(sam3_model)
    device = mm.get_torch_device()
    dtype = sam3_model.model.get_dtype()
    diffusion_model = sam3_model.model.diffusion_model
    if not hasattr(diffusion_model, "forward_video"):
        raise RuntimeError(
            "Connected sam3_model does not support SAM 3 video tracking (forward_video). "
            "Load sam3.1_multiplex_fp16.safetensors via Load Checkpoint."
        )

    # Estimate total steps for smooth progress bar
    total_steps = 0
    for k, _ in valid_kfs:
        lo, hi = _segment_bounds_for(k)
        total_steps += (hi - k + 1) + (k - lo + 1 if k > lo else 0)
    if pos_prompt:
        total_steps += total_frames
    if exc_mode_clean != "local_frames_only":
        for k, _ in valid_exc:
            total_steps += (total_frames - k) + (k + 1 if k > 0 else 0)
    if exc_prompt:
        total_steps += total_frames
    pbar = comfy.utils.ProgressBar(max(1, total_steps))

    def _run_slice_individual(slice_bhwc: torch.Tensor, init_t, text_prompts=None, max_obj=1, det_thresh=0.5, det_int=1) -> list[np.ndarray]:
        n_s = int(slice_bhwc.shape[0])
        frames_in = slice_bhwc[..., :3].float().movedim(-1, 1).contiguous()
        res = diffusion_model.forward_video(
            images=frames_in,
            initial_masks=init_t,
            pbar=pbar,
            text_prompts=text_prompts,
            new_det_thresh=float(det_thresh),
            max_objects=int(max_obj),
            detect_interval=int(det_int),
            target_device=device,
            target_dtype=dtype,
        )
        return _unpack_individual_sam3_masks(res.get("packed_masks"), n_s, h, w)

    def _track_single_seed_range(seed_hw: np.ndarray, k: int, lo: int, hi: int) -> np.ndarray:
        full_k = np.zeros((total_frames, h, w), dtype=np.float32)
        if lo > hi or k < lo or k > hi:
            return full_k
        init_t = torch.from_numpy((seed_hw >= 0.5).astype(np.float32)).to(device=device, dtype=dtype)[None, None, :, :]
        fwd_list = _run_slice_individual(images_bhwc[k:hi + 1], init_t=init_t, text_prompts=None, max_obj=1)
        if fwd_list:
            full_k[k:hi + 1] = fwd_list[0]
        if k > lo:
            rev_imgs = torch.flip(images_bhwc[lo:k + 1], dims=[0]).contiguous()
            bwd_list = _run_slice_individual(rev_imgs, init_t=init_t, text_prompts=None, max_obj=1)
            if bwd_list:
                full_k[lo:k] = bwd_list[0][::-1][:-1]
        full_k[k] = np.maximum(full_k[k], np.clip(seed_hw.astype(np.float32), 0.0, 1.0))
        return full_k

    objects_out = []
    pos_seqs_bin: list[np.ndarray] = []
    pos_kf_bin_map: dict[int, np.ndarray] = {k: (seed_hw >= 0.5) for (k, seed_hw) in valid_kfs}
    next_oid = 0

    # 1. Positive painted keyframes (clamped cleanly by Empty Break barriers!)
    for k, seed_hw in valid_kfs:
        lo, hi = _segment_bounds_for(k)
        seq = _track_single_seed_range(seed_hw, k, lo, hi)
        for ef in empty_sorted:
            seq[ef] = 0.0
        hits = int((seq.max(axis=(1, 2)) >= 0.5).sum())
        pos_seqs_bin.append(seq >= 0.5)
        objects_out.append({
            "id": next_oid,
            "label": f"KF F{k}" + (f" [{lo}-{hi}]" if (lo > 0 or hi < total_frames - 1) else ""),
            "source": "keyframe",
            "packed": _pack_mask_seq(seq),
            "frame_hits": hits,
        })
        next_oid += 1

    # 2. Continuous open-vocabulary positive new-object detection (each detected object gets its own ID!)
    if pos_prompt:
        if sam3_clip is None:
            raise RuntimeError(
                "track_new_prompt requires sam3_clip. Wire sam3_clip from the same Load Checkpoint as sam3_model."
            )
        text_prompts = _extract_sam3_video_text_prompts(sam3_clip, pos_prompt, device, dtype)
        if text_prompts:
            det_objs = _run_slice_individual(
                images_bhwc,
                init_t=None,
                text_prompts=text_prompts,
                max_obj=max(1, int(max_objects)),
                det_thresh=float(np.clip(track_det_threshold, 0.05, 0.95)),
                det_int=max(1, int(detect_interval)),
            )
            for di, seq in enumerate(det_objs):
                for ef in empty_sorted:
                    seq[ef] = 0.0
                hits = int((seq.max(axis=(1, 2)) >= 0.5).sum())
                if hits <= 0:
                    continue
                pos_seqs_bin.append(seq >= 0.5)
                objects_out.append({
                    "id": next_oid,
                    "label": f"Auto #{di}",
                    "source": "prompt",
                    "packed": _pack_mask_seq(seq),
                    "frame_hits": hits,
                })
                next_oid += 1

    # 3. Negative Distractor Tracking with Runaway-Area & Positive-Subject Collision Guards
    exc_accum = np.zeros((total_frames, h, w), dtype=np.float32)
    exc_direct_frames: set[int] = set()
    exclude_warnings: list[str] = []
    has_exc = False
    frame_area = float(h * w)

    def _subject_overlap_ratio(mask_bin: np.ndarray, t_idx: int) -> float:
        best = 0.0
        for pbin in pos_seqs_bin:
            pt = pbin[t_idx]
            p_area = int(pt.sum())
            if p_area < 80:
                continue
            ov = float((mask_bin & pt).sum()) / float(p_area)
            if ov > best:
                best = ov
        return best

    for k, eseed in valid_exc:
        eseed_clean = np.clip(eseed.astype(np.float32), 0.0, 1.0)
        eseed_bin = eseed_clean >= 0.5
        seed_area = float(eseed_bin.sum())
        if seed_area < 1.0:
            continue

        exc_direct_frames.add(k)
        exc_accum[k] = np.maximum(exc_accum[k], eseed_clean)
        has_exc = True

        if exc_mode_clean == "local_frames_only":
            continue

        # Guard 1: If the user painted Exclude directly over >= 55% of a tracked positive subject
        # on frame k, tracking it across 0..T-1 would track & erase the subject across the whole video!
        if pos_seqs_bin and _subject_overlap_ratio(eseed_bin, k) >= 0.55:
            msg = f"Exclude F{k} overlaps tracked subject — kept local-only on F{k} to protect video mask"
            exclude_warnings.append(msg)
            print(f"[FrameMaskEditor] {msg}")
            continue

        eseq = _track_single_seed_range(eseed_clean, k, 0, total_frames - 1)

        # Guard 2 & 3: Per-frame runaway explosion & positive-subject collision filtering
        if seed_area >= frame_area * 0.35:
            max_allowed_area = frame_area * 0.85
        else:
            max_allowed_area = min(frame_area * 0.55, max(seed_area * 4.0, seed_area + frame_area * 0.08))

        rejected = 0
        tracked_other = 0
        for t in range(total_frames):
            if t == k:
                eseq[t] = eseed_clean
                continue
            eb = eseq[t] >= 0.5
            area_t = float(eb.sum())
            if area_t < 1.0:
                continue
            tracked_other += 1
            # Reject runaway background/scene grab
            if area_t > max_allowed_area:
                eseq[t] = 0.0
                rejected += 1
                continue
            # Reject SAM 3 drift onto positive subject
            if pos_seqs_bin and _subject_overlap_ratio(eb, t) >= 0.60:
                eseq[t] = 0.0
                rejected += 1
                continue
            # Never let a remote exclude track from k != t overwrite an explicit positive keyframe on t
            if t in pos_kf_bin_map:
                pk = pos_kf_bin_map[t]
                pk_area = int(pk.sum())
                if pk_area >= 80 and (float((eb & pk).sum()) / float(pk_area)) >= 0.30:
                    eseq[t] = 0.0
                    rejected += 1
                    continue

        # If SAM 3 drifted/exploded on >= 30% of tracked frames, collapse this exclude safely to local frame k
        if tracked_other > 0 and (rejected / float(tracked_other)) >= 0.30:
            eseq[:] = 0.0
            eseq[k] = eseed_clean
            msg = f"Exclude F{k} drifted/expanded during tracking — safely kept local-only on F{k}"
            exclude_warnings.append(msg)
            print(f"[FrameMaskEditor] {msg}")

        exc_accum = np.maximum(exc_accum, eseq)

    if exc_prompt:
        if sam3_clip is None:
            raise RuntimeError(
                "exclude_prompt requires sam3_clip. Wire sam3_clip from the same Load Checkpoint as sam3_model."
            )
        exc_tp = _extract_sam3_video_text_prompts(sam3_clip, exc_prompt, device, dtype)
        if exc_tp:
            exc_objs = _run_slice_individual(
                images_bhwc,
                init_t=None,
                text_prompts=exc_tp,
                max_obj=max(1, int(max_objects)),
                det_thresh=float(np.clip(track_det_threshold, 0.05, 0.95)),
                det_int=max(1, int(detect_interval)),
            )
            for eseq in exc_objs:
                for kp, pk in pos_kf_bin_map.items():
                    if kp not in exc_direct_frames:
                        pk_area = int(pk.sum())
                        if pk_area >= 80 and (float(((eseq[kp] >= 0.5) & pk).sum()) / float(pk_area)) >= 0.85:
                            eseq[kp] = 0.0
                exc_accum = np.maximum(exc_accum, eseq)
                has_exc = True

    return {
        "sig": track_sig,
        "frame_count": total_frames,
        "width": w,
        "height": h,
        "objects": objects_out,
        "exclude_packed": _pack_mask_seq(exc_accum) if has_exc else None,
        "exclude_warnings": exclude_warnings,
    }


def _load_all_video_frames_rgb(path: str) -> torch.Tensor:
    """Decode all frames of a standalone video/animated file into (T, H, W, 3) float32 tensor."""
    ext = os.path.splitext(path)[1].lower()
    frames = []
    if ext in VIDEO_EXTS and ext != ".gif":
        cap = cv2.VideoCapture(path)
        if not cap.isOpened():
            raise ValueError(f"Could not open video file: {path}")
        try:
            while True:
                ok, bgr = cap.read()
                if not ok or bgr is None:
                    break
                frames.append(cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB))
        finally:
            cap.release()
    else:
        with Image.open(path) as im:
            n = int(getattr(im, "n_frames", 1) or 1)
            for i in range(n):
                if n > 1:
                    im.seek(i)
                frames.append(np.array(ImageOps.exif_transpose(im).convert("RGB"), dtype=np.uint8))
    if not frames:
        raise ValueError(f"No frames decoded from: {path}")
    arr = np.stack(frames, axis=0).astype(np.float32) / 255.0
    return torch.from_numpy(arr)


def _build_track_signature(
    total_frames: int,
    h: int,
    w: int,
    vid_u8: Optional[np.ndarray],
    kf_files: dict[int, str],
    exc_files: dict[int, str],
    empty_set: set[int],
    pos_prompt: str,
    exc_prompt: str,
    track_det_threshold: float,
    max_objects: int,
    detect_interval: int,
    mask_combine_mode: str,
    threshold: float,
    min_island_area: int,
    fill_pinholes_px: int,
    edge_refine: str,
    wired_mask_sig: str = "",
    exclude_mode: str = "track_distractor_safe",
) -> str:
    """Deterministic signature for _LIVE_TRACK_CACHE so modal Track Clip & Queue Prompt share cache."""
    hs = hashlib.sha256()
    hs.update(
        f"v3.1|{total_frames}|{h}|{w}|{mask_combine_mode}|{pos_prompt}|{exc_prompt}|{exclude_mode}|"
        f"{float(track_det_threshold):.3f}|{int(max_objects)}|{int(detect_interval)}|"
        f"{float(threshold):.3f}|{int(min_island_area)}|{int(fill_pinholes_px)}|"
        f"{'smooth' if str(edge_refine) == 'smooth_edges' else 'raw'}|{wired_mask_sig}".encode("utf-8")
    )
    if vid_u8 is not None and len(vid_u8) > 0:
        sample_idxs = sorted({0, len(vid_u8) // 2, len(vid_u8) - 1})
        for si in sample_idxs:
            fr = vid_u8[si]
            hs.update(f"|vf{si}:{int(fr[::8, ::8].sum())}".encode("utf-8"))
    hs.update(f"|emp:{','.join(str(x) for x in sorted(empty_set))}".encode("utf-8"))
    for k_idx, k_fn in sorted(kf_files.items()):
        kp = _resolve_mask_path(k_fn)
        if kp and os.path.isfile(kp):
            st = os.stat(kp)
            hs.update(f"|kf{k_idx}:{k_fn}:{st.st_mtime_ns}:{st.st_size}".encode("utf-8"))
        else:
            hs.update(f"|kf{k_idx}:{k_fn}".encode("utf-8"))
    for k_idx, k_fn in sorted(exc_files.items()):
        kp = _resolve_mask_path(k_fn)
        if kp and os.path.isfile(kp):
            st = os.stat(kp)
            hs.update(f"|ex{k_idx}:{k_fn}:{st.st_mtime_ns}:{st.st_size}".encode("utf-8"))
        else:
            hs.update(f"|ex{k_idx}:{k_fn}".encode("utf-8"))
    return hs.hexdigest()


# ---------------------------------------------------------------------------
# Node: FrameMaskEditor (AusBoss-Styled Frame Selector + Precision Mask Editor)
# ---------------------------------------------------------------------------

_FME_OUTPUT_SLOT_NAMES = (
    "image",
    "mask",
    "frame_index",
    "original",
    "width",
    "height",
    "prompt_image",
    "mask_overlay",
    "exclude_mask",
    "id_preview",
)
_FME_ALL_OUTPUT_SLOTS = frozenset(range(len(_FME_OUTPUT_SLOT_NAMES)))
_FME_HEAVY_OUTPUT_SLOTS = (0, 1, 3, 6, 7, 8, 9)


def _parse_wired_outputs_str(raw: str) -> Optional[set[int]]:
    s = str(raw or "").strip().lower()
    if not s:
        return None
    if s == "all":
        return set(_FME_ALL_OUTPUT_SLOTS)
    if s == "none":
        return set()
    out: set[int] = set()
    for tok in re.split(r"[\s,;]+", s):
        if not tok:
            continue
        try:
            idx = int(tok)
        except ValueError:
            continue
        if 0 <= idx < len(_FME_OUTPUT_SLOT_NAMES):
            out.add(idx)
    return out


def _resolve_active_output_slots(
    unique_id,
    prompt,
    wired_outputs: str = "",
) -> set[int]:
    """Return the exact output slot indices consumed by active downstream nodes.

    - Uses ComfyUI's live `PROMPT` graph dict when available (already resolves
      Reroute, GetNode/SetNode, and muted/bypassed nodes accurately).
    - Falls back to the JS-synced `wired_outputs` string if `prompt` is absent.
    - Falls back to all 10 slots for direct Python calls without graph metadata.
    """
    if isinstance(prompt, dict) and len(prompt) > 0 and unique_id is not None:
        uid_str = str(unique_id)
        found: set[int] = set()
        for node_def in prompt.values():
            if not isinstance(node_def, dict):
                continue
            ins = node_def.get("inputs")
            if not isinstance(ins, dict):
                continue
            for val in ins.values():
                if isinstance(val, (list, tuple)) and len(val) >= 2 and str(val[0]) == uid_str:
                    try:
                        slot = int(val[1])
                    except (TypeError, ValueError):
                        continue
                    if 0 <= slot < len(_FME_OUTPUT_SLOT_NAMES):
                        found.add(slot)
        return found

    parsed = _parse_wired_outputs_str(wired_outputs)
    if parsed is not None:
        return parsed
    return set(_FME_ALL_OUTPUT_SLOTS)


class FrameMaskEditor:
    CATEGORY = "Pose Track & Scale"
    DESCRIPTION = (
        "AusBoss-styled frame selector, precision VFX Mask Editor, and dynamic "
        "SAM 3.1 bidirectional multi-keyframe video tracker (v3.0) built for SeC "
        "Video Segmentation, MatAnyone 2 matting, or standalone video masking. "
        "Inside the full-screen editor: Auto Best-Frame sharpness scanner, live "
        "SAM 3 + / - Text Find, Multi-Point SAM Pick (S) click & smart stroke "
        "refine session, 1-click BiRefNet Subject/Background, Include (+) & "
        "Exclude (-) layers, Empty-Frame Stop Barriers, in-editor Track Clip "
        "with live Scrub-to-Fix and clickable per-object ID toggles (zero "
        "re-run cache), Live Edge-Polish split-wipe preview, Import/Export PNG, "
        "LAB Color Wand (W), Smart Color Brush (C), Polygon Roto Pen (P), Lasso, "
        "Flood Fill, Alt+RMB brush size/softness, and Eye Cutout/B&W View (V). "
        "Includes temporal anti-flicker smoothing, boundary-aware BiRefNet fine "
        "edges + 2-pass color decontamination, separate exclude_mask & color-"
        "coded id_preview outputs, and per-node Free VRAM."
    )
    SEARCH_ALIASES = [
        "frame mask editor",
        "sec input mask",
        "mask editor",
        "frame select",
        "roto mask",
        "polygon mask",
        "video frame mask",
    ]

    @classmethod
    def INPUT_TYPES(cls):
        media_list = _list_media_files("input folder")
        return {
            "required": {
                "source_mode": (
                    ["input folder", "output folder"],
                    {
                        "default": "input folder",
                        "tooltip": (
                            "Which ComfyUI folder the standalone media picker "
                            "lists (Inputs or Outputs). Ignored when an "
                            "upstream images wire is connected."
                        ),
                    },
                ),
                "media_file": (
                    "STRING",
                    {
                        "default": media_list[0] if media_list else "",
                        "tooltip": (
                            "Image or video filename inside ComfyUI's input or "
                            "output folder. Ignored when images is wired in."
                        ),
                    },
                ),
                "frame_index": (
                    "INT",
                    {
                        "default": 0,
                        "min": 0,
                        "max": 100000,
                        "step": 1,
                        "tooltip": (
                            "Zero-based frame selected for mask painting and "
                            "output. Pick the sharpest, least motion-blurred "
                            "frame in your clip and wire the frame_index "
                            "output straight into SeC's annotation_frame_idx."
                        ),
                    },
                ),
                "mask_file": (
                    "STRING",
                    {
                        "default": "",
                        "tooltip": (
                            "Saved precision mask PNG created by Open Mask "
                            "Editor (stored inside input/frame_mask_editor so "
                            "saved workflows keep your painted mask across "
                            "restarts)."
                        ),
                    },
                ),
                "mask_combine_mode": (
                    ["replace_with_painted", "add_to_input", "subtract_from_input", "input_only"],
                    {
                        "default": "replace_with_painted",
                        "tooltip": (
                            "How your painted mask combines with an optional "
                            "wired input mask. replace_with_painted: uses your "
                            "painted mask directly (falls back to input mask "
                            "if nothing is painted). add_to_input: paints "
                            "additions onto the wired mask. "
                            "subtract_from_input: erases painted regions out "
                            "of the wired mask. input_only: passes wired mask "
                            "through conditioning untouched."
                        ),
                    },
                ),
                "sec_binarize": (
                    "BOOLEAN",
                    {
                        "default": True,
                        "tooltip": (
                            "Outputs a crisp 0/1 binary mask matching SeC-4B's "
                            "internal (> 0.5) mask prompt threshold so what "
                            "you see is 100% what SeC-4B tracks."
                        ),
                    },
                ),
                "threshold": (
                    "FLOAT",
                    {
                        "default": 0.50,
                        "min": 0.05,
                        "max": 0.95,
                        "step": 0.05,
                        "tooltip": (
                            "Cutoff value used when converting soft strokes or "
                            "wired masks to binary foreground (0.50 matches "
                            "SeC-4B's native cutoff)."
                        ),
                    },
                ),
                "min_island_area": (
                    "INT",
                    {
                        "default": 64,
                        "min": 0,
                        "max": 10000,
                        "step": 8,
                        "tooltip": (
                            "Deletes stray disconnected brush speckles smaller "
                            "than this many pixels so SeC-4B never latches "
                            "onto accidental dots. Set 0 to keep every pixel."
                        ),
                    },
                ),
                "fill_pinholes_px": (
                    "INT",
                    {
                        "default": 32,
                        "min": 0,
                        "max": 10000,
                        "step": 8,
                        "tooltip": (
                            "Automatically plugs tiny accidental gaps inside "
                            "your painted mask up to this pixel area while "
                            "leaving intentional larger cutouts (like jewelry "
                            "or arms) open. Set 0 to disable."
                        ),
                    },
                ),
                "edge_grow_px": (
                    "INT",
                    {
                        "default": 0,
                        "min": -64,
                        "max": 64,
                        "step": 1,
                        "tooltip": (
                            "Shrinks (negative) or expands (positive) the "
                            "cleaned mask edge in pixels. Try -1 or -2 if a "
                            "mask slightly bleeds onto background edges."
                        ),
                    },
                ),
                "edge_refine": (
                    ["smooth_edges", "none", "grabcut_snap", "guided_snap", "guided_thin_snap", "birefnet_fine_edges"],
                    {
                        "default": "smooth_edges",
                        "tooltip": (
                            "Boundary refinement applied to the mask. "
                            "smooth_edges: removes shaky hand-stroke jaggies "
                            "for clean SeC-4B memory locking. none: keeps raw "
                            "pixel-exact strokes. grabcut_snap: snaps edges "
                            "onto the RGB silhouette inside a narrow band. "
                            "guided_snap: 3-channel RGB Color Guided Filter "
                            "(r=6) for clothing borders, limbs, and hair. "
                            "guided_thin_snap: chroma-boosted CIELAB 2-pass "
                            "guided filter (r=3->2) engineered for 2-6px "
                            "beads, threads, jewelry, and borders against "
                            "skin. birefnet_fine_edges: boundary-aware BiRefNet "
                            "fusion that refines outer subject hair/fur strands "
                            "while preserving interior splits and painted edges "
                            "(turn off sec_binarize to preserve soft alpha)."
                        ),
                    },
                ),
                "feather_px": (
                    "INT",
                    {
                        "default": 0,
                        "min": 0,
                        "max": 64,
                        "step": 1,
                        "tooltip": (
                            "Gaussian blur radius on the output mask. Keep at "
                            "0 for SeC-4B input_mask (SeC expects crisp binary "
                            "edges); raise only when feeding an inpaint node."
                        ),
                    },
                ),
                "invert_mask": (
                    "BOOLEAN",
                    {
                        "default": False,
                        "tooltip": "Flip foreground (white) and background (black) on the final mask.",
                    },
                ),
                "painted_area": (
                    ["keep picture", "fill"],
                    {
                        "default": "keep picture",
                        "tooltip": (
                            "How the masked region appears on the image output. "
                            "keep picture: passes the untouched selected frame "
                            "(recommended for SeC-4B). fill: paints a flat grey "
                            "fill over the masked area."
                        ),
                    },
                ),
                "overlay_style": (
                    ["red_tint", "teal_tint", "green_tint", "contour_only", "cutout_dim_bg", "rgba_embedded", "id_labels"],
                    {
                        "default": "red_tint",
                        "tooltip": (
                            "How the mask_overlay output embeds or overlays "
                            "the mask onto the selected frame. red_tint / "
                            "teal_tint / green_tint: semi-transparent color "
                            "tint + crisp boundary outline. contour_only: "
                            "2px outline only over untouched pixels. "
                            "cutout_dim_bg: keeps masked subject bright and "
                            "dims background to 25%. rgba_embedded: outputs "
                            "a 4-channel RGBA image with the mask embedded "
                            "directly in the alpha channel (plus 2-pass color "
                            "decontamination for soft hair/strand edges). "
                            "id_labels: color-codes every tracked object with "
                            "bold ID 0 / ID 1 / ID 2 badges."
                        ),
                    },
                ),
            },
            "optional": {
                "images": (
                    "IMAGE",
                    {
                        "tooltip": (
                            "Optional wired video or image batch (e.g. from "
                            "VHS_LoadVideo or Get_video_original). When wired, "
                            "frame_index selects from this batch and caches "
                            "all frames for live scrubbing in the editor."
                        )
                    },
                ),
                "mask": (
                    "MASK",
                    {
                        "tooltip": (
                            "Optional wired starting mask (single frame or "
                            "full batch). Can be refined in the editor or "
                            "combined via mask_combine_mode."
                        )
                    },
                ),
                "sam3_model": (
                    "MODEL",
                    {
                        "tooltip": (
                            "Optional SAM 3.1 MODEL from Load Checkpoint "
                            "(sam3.1_multiplex_fp16.safetensors). Enables fast "
                            "in-editor SAM Pick (S), + / - Text Find, and "
                            "dynamic bidirectional video tracking (sam3_track_video)."
                        )
                    },
                ),
                "sam3_clip": (
                    "CLIP",
                    {
                        "tooltip": (
                            "Optional SAM 3.1 CLIP from the same Load Checkpoint "
                            "as sam3_model. Enables live in-editor + / - Text Find."
                        )
                    },
                ),
                "video_mode": (
                    ["single_seed_frame", "sam3_track_video"],
                    {
                        "default": "single_seed_frame",
                        "tooltip": (
                            "single_seed_frame: outputs 1-frame (1, H, W) seed "
                            "mask + frame_index for SeCVideoSegmentation or "
                            "MatAnyoneMatte. sam3_track_video: dynamically "
                            "propagates your finalized mask from frame_index "
                            "across the ENTIRE video bidirectionally (forward "
                            "K->end + backward K->0) via SAM 3.1's memory-bank "
                            "video tracker (no static overlay freeze!)."
                        ),
                    },
                ),
                "birefnet_model": (
                    _list_bg_removal_models(),
                    {
                        "default": "auto",
                        "tooltip": (
                            "Background-removal model in models/background_removal "
                            "used by edge_refine = birefnet_fine_edges and the "
                            "editor's 1-click Subject / Background buttons "
                            "(auto prefers birefnet.safetensors)."
                        ),
                    },
                ),
                "free_vram": (
                    "BOOLEAN",
                    {
                        "default": False,
                        "tooltip": (
                            "Unloads ONLY SAM 3 (+ CLIP) and BiRefNet from VRAM "
                            "immediately after this node finishes so downstream "
                            "video / diffusion models get full GPU memory."
                        ),
                    },
                ),
                "keyframe_masks": (
                    "STRING",
                    {
                        "default": "",
                        "tooltip": (
                            "JSON map of per-frame saved keyframe masks written "
                            "automatically by the Precision Mask Editor (e.g. "
                            "'{\"0\": \"f0.png\", \"75\": \"f75.png\"}') for "
                            "multi-keyframe re-entry and multi-object tracking."
                        ),
                    },
                ),
                "track_new_prompt": (
                    "STRING",
                    {
                        "default": "",
                        "tooltip": (
                            "Optional SAM 3.1 continuous text prompt used in "
                            "sam3_track_video mode (e.g. 'pigeon, bird' or 'snake') "
                            "to automatically detect and track NEW objects arriving "
                            "mid-clip or re-entering after occlusion — works standalone "
                            "or unioned with your painted keyframe masks."
                        ),
                    },
                ),
                "track_det_threshold": (
                    "FLOAT",
                    {
                        "default": 0.45,
                        "min": 0.10,
                        "max": 0.95,
                        "step": 0.05,
                        "tooltip": (
                            "Confidence threshold for continuous new-object detection "
                            "when track_new_prompt is set (0.40-0.50 catches fast "
                            "fly-ins and partial edge entries)."
                        ),
                    },
                ),
                "max_objects": (
                    "INT",
                    {
                        "default": 12,
                        "min": 1,
                        "max": 64,
                        "step": 1,
                        "tooltip": (
                            "Max simultaneously tracked objects for track_new_prompt "
                            "(keep >= 12 for 4-5 arriving birds/objects so SAM 3 "
                            "never stops detecting newcomers)."
                        ),
                    },
                ),
                "detect_interval": (
                    "INT",
                    {
                        "default": 2,
                        "min": 1,
                        "max": 30,
                        "step": 1,
                        "tooltip": (
                            "Run track_new_prompt new-object detection every N frames "
                            "(1 = every frame for fast fly-ins; 2-3 = faster)."
                        ),
                    },
                ),
                "empty_frames": (
                    "STRING",
                    {
                        "default": "",
                        "tooltip": (
                            "Comma-separated stop/empty frame indices or ranges "
                            "(e.g. '28,65' or '28-65'). Halts positive keyframe "
                            "propagation cleanly at those boundaries so absent "
                            "objects never ghost onto empty frames and GPU time "
                            "is saved."
                        ),
                    },
                ),
                "exclude_masks": (
                    "STRING",
                    {
                        "default": "",
                        "tooltip": (
                            "JSON map of per-frame negative distractor masks "
                            "painted on the Exclude (-) layer in the editor. "
                            "Each exclude keyframe is tracked bidirectionally "
                            "and subtracted from every frame."
                        ),
                    },
                ),
                "exclude_prompt": (
                    "STRING",
                    {
                        "default": "",
                        "tooltip": (
                            "Optional SAM 3.1 continuous negative text prompt "
                            "(e.g. 'person, statue, shadow') tracked across "
                            "the clip in sam3_track_video mode and subtracted "
                            "from every frame."
                        ),
                    },
                ),
                "track_object_ids": (
                    "STRING",
                    {
                        "default": "",
                        "tooltip": (
                            "Comma-separated tracked object IDs to keep "
                            "('' or 'all' = keep all; '0,2' = keep only ID 0 "
                            "& ID 2; 'none' = output blank). Toggling IDs "
                            "reuses the bit-packed cache with zero SAM 3 re-run!"
                        ),
                    },
                ),
                "temporal_smooth": (
                    "INT",
                    {
                        "default": 0,
                        "min": 0,
                        "max": 5,
                        "step": 1,
                        "tooltip": (
                            "Zero-VRAM temporal median/hysteresis anti-flicker "
                            "window radius in frames (0 = off; 1-2 = removes "
                            "1-frame SAM edge pops and wingbeat chatter while "
                            "keeping motion crisp)."
                        ),
                    },
                ),
                "exclude_mode": (
                    ["track_distractor_safe", "local_frames_only"],
                    {
                        "default": "track_distractor_safe",
                        "tooltip": (
                            "How painted Exclude (-) keyframes behave in "
                            "sam3_track_video mode. track_distractor_safe: "
                            "tracks distinct distractor objects with automatic "
                            "runaway-explosion & subject-collision guards so "
                            "an Exclude stroke can NEVER wipe out your hero "
                            "subject across the video. local_frames_only: "
                            "subtracts painted Exclude masks strictly on the "
                            "exact frames you painted them (zero SAM 3 drift)."
                        ),
                    },
                ),
                "wired_outputs": (
                    "STRING",
                    {
                        "default": "",
                        "tooltip": (
                            "Internal auto-synced list of connected output slot "
                            "indices (e.g. '1' or '1,7'). Managed automatically "
                            "by the node UI so unwired video/preview outputs are "
                            "skipped in sam3_track_video mode to save RAM."
                        ),
                    },
                ),
            },
            "hidden": {
                "unique_id": "UNIQUE_ID",
                "prompt": "PROMPT",
            },
        }

    RETURN_TYPES = ("IMAGE", "MASK", "INT", "IMAGE", "INT", "INT", "IMAGE", "IMAGE", "MASK", "IMAGE")
    RETURN_NAMES = ("image", "mask", "frame_index", "original", "width", "height", "prompt_image", "mask_overlay", "exclude_mask", "id_preview")
    OUTPUT_NODE = True
    OUTPUT_TOOLTIPS = (
        "Selected frame (or full tracked video in sam3_track_video mode) in BHWC format.",
        "Conditioned mask: (1, H, W) seed for SeC-4B / MatAnyone in single_seed_frame mode, or full dynamically tracked (T, H, W) video mask batch in sam3_track_video mode.",
        "Exact zero-based anchor frame index clamped to clip length. Wire straight into SeCVideoSegmentation.annotation_frame_idx.",
        "Untouched original selected frame (or full original video in sam3_track_video mode).",
        "Native width of the frame in pixels.",
        "Native height of the frame in pixels.",
        "Frame(s) with non-masked background dimmed onto white for clean VLM / prompt inspection.",
        "Frame(s) with the final conditioned mask visually overlayed (tint/outline/cutout/id_labels) or embedded into RGBA alpha (rgba_embedded) according to overlay_style.",
        "Tracked negative distractor mask batch (Exclude layer + exclude_prompt), matching (T, H, W) in sam3_track_video or (1, H, W) in single_seed_frame.",
        "Color-coded multi-object preview with bold ID 0 / ID 1 / ID 2 centroid badges and red-tinted exclude regions.",
    )
    FUNCTION = "extract_and_mask"

    @classmethod
    def IS_CHANGED(
        cls,
        source_mode="input folder",
        media_file="",
        frame_index=0,
        mask_file="",
        video_mode="single_seed_frame",
        birefnet_model="auto",
        keyframe_masks="",
        track_new_prompt="",
        track_det_threshold=0.45,
        max_objects=12,
        detect_interval=2,
        empty_frames="",
        exclude_masks="",
        exclude_prompt="",
        track_object_ids="",
        temporal_smooth=0,
        exclude_mode="track_distractor_safe",
        wired_outputs="",
        unique_id=None,
        **kwargs,
    ):
        nid = _safe_id(unique_id or "0") if unique_id is not None else None
        refresh_tok = _REFRESH_NONCE.get(nid, 0) if nid is not None else _REFRESH_GLOBAL_SEQ
        h = hashlib.sha256()
        h.update(
            f"{source_mode}|{media_file}|{frame_index}|{mask_file}|{video_mode}|{birefnet_model}|"
            f"{keyframe_masks}|{track_new_prompt}|{track_det_threshold}|{max_objects}|{detect_interval}|"
            f"{empty_frames}|{exclude_masks}|{exclude_prompt}|{track_object_ids}|{temporal_smooth}|{exclude_mode}|"
            f"wo:{wired_outputs}|ref:{refresh_tok}".encode("utf-8")
        )
        mpath = _resolve_mask_path(mask_file)
        if mpath and os.path.isfile(mpath):
            st = os.stat(mpath)
            h.update(f"|m:{st.st_mtime_ns}:{st.st_size}".encode("utf-8"))
        for k_idx, k_fn in sorted(_parse_keyframe_masks(keyframe_masks).items()):
            kp = _resolve_mask_path(k_fn)
            if kp and os.path.isfile(kp):
                st = os.stat(kp)
                h.update(f"|kf{k_idx}:{st.st_mtime_ns}:{st.st_size}".encode("utf-8"))
        for k_idx, k_fn in sorted(_parse_keyframe_masks(exclude_masks).items()):
            kp = _resolve_mask_path(k_fn)
            if kp and os.path.isfile(kp):
                st = os.stat(kp)
                h.update(f"|ex{k_idx}:{st.st_mtime_ns}:{st.st_size}".encode("utf-8"))
        fpath = _resolve_media_path(media_file, source_mode)
        if fpath and os.path.isfile(fpath):
            st = os.stat(fpath)
            h.update(f"|f:{st.st_mtime_ns}:{st.st_size}".encode("utf-8"))
        return h.hexdigest()

    def extract_and_mask(
        self,
        source_mode="input folder",
        media_file="",
        frame_index=0,
        mask_file="",
        mask_combine_mode="replace_with_painted",
        sec_binarize=True,
        threshold=0.50,
        min_island_area=64,
        fill_pinholes_px=32,
        edge_grow_px=0,
        edge_refine="smooth_edges",
        feather_px=0,
        invert_mask=False,
        painted_area="keep picture",
        overlay_style="red_tint",
        images=None,
        mask=None,
        sam3_model=None,
        sam3_clip=None,
        video_mode="single_seed_frame",
        birefnet_model="auto",
        free_vram=False,
        keyframe_masks="",
        track_new_prompt="",
        track_det_threshold=0.45,
        max_objects=12,
        detect_interval=2,
        empty_frames="",
        exclude_masks="",
        exclude_prompt="",
        track_object_ids="",
        temporal_smooth=0,
        exclude_mode="track_distractor_safe",
        wired_outputs="",
        unique_id=None,
        prompt=None,
    ):
        nid = _safe_id(unique_id or "0")
        file_alpha_mask = None
        media_path = None

        # Remember wired SAM 3 refs for live in-editor SAM Pick / Text Find
        if sam3_model is not None or sam3_clip is not None:
            _GLOBAL_SAM3_CACHE["wired"] = {
                "model": sam3_model if sam3_model is not None else (_GLOBAL_SAM3_CACHE.get("wired") or {}).get("model"),
                "clip": sam3_clip if sam3_clip is not None else (_GLOBAL_SAM3_CACHE.get("wired") or {}).get("clip"),
            }

        try:
            if images is not None:
                arr = images.detach().cpu().numpy()
                if arr.ndim == 3:
                    arr = arr[None, ...]
                total_frames = int(arr.shape[0])
                h, w = int(arr.shape[1]), int(arr.shape[2])
                idx = max(0, min(int(frame_index), total_frames - 1))
                frames_u8_all = np.empty((total_frames, h, w, 3), dtype=np.uint8)
                for _ti in range(total_frames):
                    frames_u8_all[_ti] = np.clip(arr[_ti, :, :, :3] * 255.0, 0.0, 255.0).astype(np.uint8)
                rgb_u8 = frames_u8_all[idx]

                prev_c = _LIVE_NODE_CACHE.get(nid) or {}
                cache_entry = {
                    "frames_u8": frames_u8_all,
                    "frame_count": total_frames,
                    "width": w,
                    "height": h,
                    "input_masks": None,
                    "sam3_model": sam3_model if sam3_model is not None else prev_c.get("sam3_model"),
                    "sam3_clip": sam3_clip if sam3_clip is not None else prev_c.get("sam3_clip"),
                    "updated_at": time.time(),
                }
                if mask is not None:
                    m_arr = mask.detach().cpu().numpy().astype(np.float32)
                    if m_arr.ndim == 2:
                        m_arr = m_arr[None, ...]
                    cache_entry["input_masks"] = m_arr
                _LIVE_NODE_CACHE[nid] = cache_entry
            else:
                media_path = _resolve_media_path(media_file, source_mode)
                if media_path is None:
                    raise ValueError(
                        "Connect an 'images' batch or pick an image/video file from Inputs / Outputs."
                    )
                rgb_u8, file_alpha_mask, total_frames = _load_media_frame_rgb_alpha(media_path, int(frame_index))
                idx = max(0, min(int(frame_index), total_frames - 1))
                h, w = int(rgb_u8.shape[0]), int(rgb_u8.shape[1])
                if sam3_model is not None or sam3_clip is not None:
                    prev_c = _LIVE_NODE_CACHE.get(nid) or {}
                    prev_c["sam3_model"] = sam3_model
                    prev_c["sam3_clip"] = sam3_clip
                    _LIVE_NODE_CACHE[nid] = prev_c

            # Helper to fetch optional wired input mask at any frame index
            wired_arr = None
            if mask is not None:
                wired_arr = mask.detach().cpu().numpy().astype(np.float32)
                if wired_arr.ndim == 2:
                    wired_arr = wired_arr[None, ...]

            def _wired_mask_at(fi: int) -> Optional[np.ndarray]:
                if wired_arr is not None:
                    wm = wired_arr[min(fi, wired_arr.shape[0] - 1)]
                    if wm.shape[0] != h or wm.shape[1] != w:
                        wm = cv2.resize(wm, (w, h), interpolation=cv2.INTER_LINEAR)
                    return np.clip(wm, 0.0, 1.0)
                if fi == idx and file_alpha_mask is not None:
                    return file_alpha_mask
                return None

            def _combine_masks(painted_m: Optional[np.ndarray], wired_m: Optional[np.ndarray]) -> np.ndarray:
                if mask_combine_mode == "input_only":
                    return wired_m if wired_m is not None else np.zeros((h, w), dtype=np.float32)
                if mask_combine_mode == "add_to_input":
                    base = wired_m if wired_m is not None else np.zeros((h, w), dtype=np.float32)
                    return np.maximum(base, painted_m) if painted_m is not None else base
                if mask_combine_mode == "subtract_from_input":
                    base = wired_m if wired_m is not None else np.zeros((h, w), dtype=np.float32)
                    return np.clip(base - painted_m, 0.0, 1.0) if painted_m is not None else base
                if painted_m is not None:
                    return painted_m
                if wired_m is not None:
                    return wired_m
                return np.zeros((h, w), dtype=np.float32)

            # Parse multi-keyframe positive & negative mask maps (fallback to legacy single mask_file at idx)
            kf_files = _parse_keyframe_masks(keyframe_masks)
            if not kf_files and str(mask_file or "").strip():
                kf_files = {idx: str(mask_file).strip()}
            exc_files = _parse_keyframe_masks(exclude_masks)
            empty_set = _parse_empty_frames(empty_frames, total_frames)

            decontam = (str(edge_refine) == "birefnet_fine_edges") or (not bool(sec_binarize))
            ui_objects: list[dict] = []

            if str(video_mode) == "sam3_track_video" and total_frames > 1:
                if images is not None:
                    vid_bhwc = images[..., :3].detach().float().cpu()
                    if vid_bhwc.ndim == 3:
                        vid_bhwc = vid_bhwc.unsqueeze(0)
                    vid_u8 = frames_u8_all
                else:
                    vid_bhwc = _load_all_video_frames_rgb(media_path)
                    total_frames = int(vid_bhwc.shape[0])
                    h, w = int(vid_bhwc.shape[1]), int(vid_bhwc.shape[2])
                    _vid_np = vid_bhwc.numpy()
                    vid_u8 = np.empty((total_frames, h, w, 3), dtype=np.uint8)
                    for _ti in range(total_frames):
                        vid_u8[_ti] = np.clip(_vid_np[_ti] * 255.0, 0.0, 255.0).astype(np.uint8)
                    del _vid_np
                    idx = max(0, min(idx, total_frames - 1))
                    empty_set = _parse_empty_frames(empty_frames, total_frames)

                pos_prompt = " ".join(str(track_new_prompt or "").split())
                exc_prompt = " ".join(str(exclude_prompt or "").split())
                wm_sig = ""
                if wired_arr is not None:
                    wm_sig = f"{wired_arr.shape}:{float(wired_arr[::max(1, len(wired_arr)//3), ::8, ::8].sum()):.2f}"

                track_sig = _build_track_signature(
                    total_frames=total_frames,
                    h=h,
                    w=w,
                    vid_u8=vid_u8,
                    kf_files=kf_files,
                    exc_files=exc_files,
                    empty_set=empty_set,
                    pos_prompt=pos_prompt,
                    exc_prompt=exc_prompt,
                    track_det_threshold=float(track_det_threshold),
                    max_objects=int(max_objects),
                    detect_interval=int(detect_interval),
                    mask_combine_mode=str(mask_combine_mode),
                    threshold=float(threshold),
                    min_island_area=int(min_island_area),
                    fill_pinholes_px=int(fill_pinholes_px),
                    edge_refine=str(edge_refine),
                    wired_mask_sig=wm_sig,
                    exclude_mode=str(exclude_mode),
                )

                cached_trk = _LIVE_TRACK_CACHE.get(nid)
                if (
                    cached_trk is not None
                    and cached_trk.get("sig") == track_sig
                    and int(cached_trk.get("frame_count", 0)) == total_frames
                    and int(cached_trk.get("width", 0)) == w
                    and int(cached_trk.get("height", 0)) == h
                ):
                    track_entry = cached_trk
                    print(f"[FrameMaskEditor] Reused bit-packed track cache for node {nid} ({len(track_entry.get('objects') or [])} objects, zero SAM 3 re-run)")
                else:
                    # Build crisp un-inverted seed masks for every positive keyframe
                    keyframe_seeds: list[Tuple[int, np.ndarray]] = []
                    if mask_combine_mode == "input_only":
                        wm0 = _wired_mask_at(idx)
                        if wm0 is not None and float(wm0.max()) > 1e-4:
                            keyframe_seeds.append((idx, wm0))
                    else:
                        for k_raw, k_fn in sorted(kf_files.items()):
                            ki = max(0, min(int(k_raw), total_frames - 1))
                            pm = _load_saved_mask(k_fn, h, w)
                            cm = _combine_masks(pm, _wired_mask_at(ki))
                            if float(cm.max()) <= 1e-4:
                                continue
                            seed_k = _condition_mask_for_sec(
                                raw_mask=cm,
                                rgb_u8=vid_u8[ki],
                                sec_binarize=True,
                                threshold=float(threshold),
                                min_island_area=int(min_island_area),
                                fill_pinholes_px=int(fill_pinholes_px),
                                edge_grow_px=0,
                                edge_refine="smooth_edges" if str(edge_refine) == "smooth_edges" else "none",
                                feather_px=0,
                                invert_mask=False,
                                birefnet_model=str(birefnet_model),
                            )
                            if float(seed_k.max()) > 1e-4:
                                keyframe_seeds.append((ki, seed_k))
                        if not keyframe_seeds:
                            wm0 = _wired_mask_at(idx)
                            if wm0 is not None and float(wm0.max()) > 1e-4:
                                seed_k = _condition_mask_for_sec(
                                    raw_mask=wm0,
                                    rgb_u8=vid_u8[idx],
                                    sec_binarize=True,
                                    threshold=float(threshold),
                                    min_island_area=int(min_island_area),
                                    fill_pinholes_px=int(fill_pinholes_px),
                                    edge_grow_px=0,
                                    edge_refine="smooth_edges" if str(edge_refine) == "smooth_edges" else "none",
                                    feather_px=0,
                                    invert_mask=False,
                                    birefnet_model=str(birefnet_model),
                                )
                                if float(seed_k.max()) > 1e-4:
                                    keyframe_seeds.append((idx, seed_k))

                    # Build negative distractor seeds from Exclude (-) keyframes
                    exclude_seeds: list[Tuple[int, np.ndarray]] = []
                    for k_raw, k_fn in sorted(exc_files.items()):
                        ki = max(0, min(int(k_raw), total_frames - 1))
                        em = _load_saved_mask(k_fn, h, w)
                        if em is None or float(em.max()) <= 1e-4:
                            continue
                        eseed_k = _condition_mask_for_sec(
                            raw_mask=em,
                            rgb_u8=vid_u8[ki],
                            sec_binarize=True,
                            threshold=float(threshold),
                            min_island_area=int(min_island_area),
                            fill_pinholes_px=int(fill_pinholes_px),
                            edge_grow_px=0,
                            edge_refine="smooth_edges" if str(edge_refine) == "smooth_edges" else "none",
                            feather_px=0,
                            invert_mask=False,
                            birefnet_model=str(birefnet_model),
                        )
                        if float(eseed_k.max()) > 1e-4:
                            exclude_seeds.append((ki, eseed_k))

                    if keyframe_seeds or pos_prompt or exclude_seeds or exc_prompt:
                        trk_model, trk_clip = _resolve_sam3_models(
                            nid,
                            wired_model=sam3_model,
                            wired_clip=sam3_clip,
                            need_clip=bool(pos_prompt or exc_prompt),
                            allow_autoload=True,
                        )
                        track_entry = _sam3_track_video_v3(
                            trk_model,
                            vid_bhwc,
                            keyframe_seeds=keyframe_seeds,
                            empty_frames_set=empty_set,
                            exclude_seeds=exclude_seeds,
                            sam3_clip=trk_clip,
                            track_new_prompt=pos_prompt,
                            exclude_prompt=exc_prompt,
                            exclude_mode=str(exclude_mode),
                            track_det_threshold=float(track_det_threshold),
                            max_objects=int(max_objects),
                            detect_interval=int(detect_interval),
                            track_sig=track_sig,
                        )
                        _LIVE_TRACK_CACHE[nid] = track_entry
                    else:
                        track_entry = {
                            "sig": track_sig,
                            "frame_count": total_frames,
                            "width": w,
                            "height": h,
                            "objects": [],
                            "exclude_packed": None,
                        }

                active_slots = _resolve_active_output_slots(unique_id, prompt, wired_outputs)
                need_img = 0 in active_slots
                need_mask = 1 in active_slots
                need_orig = 3 in active_slots
                need_prompt_img = 6 in active_slots
                need_overlay = 7 in active_slots
                need_exc_mask = 8 in active_slots
                need_id_preview = 9 in active_slots

                is_fill_paint = str(painted_area) == "fill"
                need_img_compute = need_img and is_fill_paint
                need_idp_compute = need_id_preview or (need_overlay and str(overlay_style) == "id_labels")
                need_ov_compute = need_overlay and (str(overlay_style) != "id_labels")
                need_fm = need_mask or need_img_compute or need_prompt_img or need_ov_compute
                need_orig_f32 = need_img_compute or need_prompt_img or need_idp_compute or need_ov_compute

                tracked_pos, tracked_exc, selected_obj_seqs = _compose_from_track_cache(
                    track_entry,
                    str(track_object_ids or ""),
                    keep_per_object=need_idp_compute,
                    need_exclude_array=(need_exc_mask or need_idp_compute),
                )
                if int(temporal_smooth) > 0:
                    if need_fm:
                        tracked_pos = _apply_temporal_smooth(tracked_pos, int(temporal_smooth), bool(sec_binarize))
                    if tracked_exc is not None and float(tracked_exc.max()) > 1e-4:
                        tracked_exc = _apply_temporal_smooth(tracked_exc, int(temporal_smooth), True)
                if need_fm:
                    for ef in empty_set:
                        if 0 <= ef < total_frames:
                            tracked_pos[ef] = 0.0

                ui_objects = [
                    {
                        "id": int(o["id"]),
                        "label": str(o["label"]),
                        "source": str(o["source"]),
                        "frame_hits": int(o["frame_hits"]),
                    }
                    for o in (track_entry.get("objects") or [])
                ]

                # Pre-allocate ONLY outputs consumed by active downstream nodes (no list + np.stack 2x RAM spike!)
                mask_arr = np.empty((total_frames, h, w), dtype=np.float32) if need_mask else None
                img_arr = np.empty((total_frames, h, w, 3), dtype=np.float32) if need_img_compute else None
                prompt_arr = np.empty((total_frames, h, w, 3), dtype=np.float32) if need_prompt_img else None
                idp_arr = np.empty((total_frames, h, w, 3), dtype=np.float32) if need_idp_compute else None
                ov_arr = None  # allocated on t == 0 to match 3ch RGB or 4ch RGBA automatically

                if need_fm or need_orig_f32:
                    for t in range(total_frames):
                        f_u8 = vid_u8[t]
                        fm = None
                        if need_fm:
                            fm = _condition_mask_for_sec(
                                raw_mask=tracked_pos[t],
                                rgb_u8=f_u8,
                                sec_binarize=bool(sec_binarize),
                                threshold=float(threshold),
                                min_island_area=int(min_island_area),
                                fill_pinholes_px=int(fill_pinholes_px),
                                edge_grow_px=int(edge_grow_px),
                                edge_refine=str(edge_refine),
                                feather_px=int(feather_px),
                                invert_mask=bool(invert_mask),
                                birefnet_model=str(birefnet_model),
                            )
                            if mask_arr is not None:
                                mask_arr[t] = fm

                        if not need_orig_f32:
                            continue

                        orig_f32 = f_u8.astype(np.float32) / 255.0
                        if img_arr is not None:
                            m3 = fm[:, :, None]
                            img_arr[t] = orig_f32 * (1.0 - m3) + 0.5 * m3
                        if prompt_arr is not None:
                            if float(fm.max()) > 1e-4:
                                m3 = fm[:, :, None]
                                prompt_arr[t] = orig_f32 * m3 + 1.0 * (1.0 - m3)
                            else:
                                prompt_arr[t] = orig_f32
                        if idp_arr is not None:
                            exc_t = tracked_exc[t] if tracked_exc is not None else None
                            frame_objs = [(oid, seq[t]) for (oid, seq) in selected_obj_seqs]
                            idp_arr[t] = _render_id_preview_frame(
                                orig_f32,
                                frame_objs,
                                exclude_mask=exc_t if (exc_t is not None and float(exc_t.max()) > 1e-4) else None,
                            )
                        if need_ov_compute:
                            ov_f32 = _render_mask_overlay_frame(
                                orig_f32, fm, str(overlay_style), decontaminate=decontam
                            )
                            if ov_arr is None:
                                ov_arr = np.empty((total_frames, h, w, int(ov_f32.shape[-1])), dtype=np.float32)
                            ov_arr[t] = ov_f32

                del tracked_pos, selected_obj_seqs

                stub_img = torch.zeros((1, 1, 1, 3), dtype=torch.float32)
                stub_mask = torch.zeros((1, 1, 1), dtype=torch.float32)

                # Zero-copy tensor reuse for untouched video streams (0 extra GB allocated!)
                orig_t = vid_bhwc if need_orig else stub_img
                if need_img:
                    img_t = torch.from_numpy(img_arr) if img_arr is not None else vid_bhwc
                else:
                    img_t = stub_img
                mask_t = torch.from_numpy(mask_arr) if mask_arr is not None else stub_mask
                prompt_t = torch.from_numpy(prompt_arr) if prompt_arr is not None else stub_img
                exc_mask_t = (
                    torch.from_numpy(np.ascontiguousarray(tracked_exc, dtype=np.float32))
                    if (need_exc_mask and tracked_exc is not None)
                    else stub_mask
                )
                del tracked_exc

                idp_t_full = torch.from_numpy(idp_arr) if idp_arr is not None else stub_img
                id_preview_t = idp_t_full if need_id_preview else stub_img
                if need_overlay:
                    if str(overlay_style) == "id_labels":
                        overlay_t = idp_t_full
                    elif ov_arr is not None:
                        overlay_t = torch.from_numpy(ov_arr)
                    else:
                        overlay_t = stub_img
                else:
                    overlay_t = stub_img

                skipped_heavy = [
                    _FME_OUTPUT_SLOT_NAMES[s] for s in _FME_HEAVY_OUTPUT_SLOTS if s not in active_slots
                ]
                built_heavy = [
                    _FME_OUTPUT_SLOT_NAMES[s] for s in _FME_HEAVY_OUTPUT_SLOTS if s in active_slots
                ]
                if skipped_heavy:
                    print(
                        f"[FrameMaskEditor] Low-RAM video outputs ({total_frames}f {w}x{h}): "
                        f"built [{', '.join(built_heavy) or 'none'}], "
                        f"skipped {len(skipped_heavy)} unwired [{', '.join(skipped_heavy)}]"
                    )
            else:
                active_mask_fn = kf_files.get(idx) or str(mask_file or "").strip()
                painted_mask = _load_saved_mask(active_mask_fn, h, w) if active_mask_fn else None
                raw_mask = _combine_masks(painted_mask, _wired_mask_at(idx))

                active_exc_fn = exc_files.get(idx) or ""
                exc_m = _load_saved_mask(active_exc_fn, h, w) if active_exc_fn else None
                if exc_m is None:
                    exc_m = np.zeros((h, w), dtype=np.float32)
                else:
                    raw_mask = np.clip(raw_mask - exc_m, 0.0, 1.0)
                if idx in empty_set:
                    raw_mask = np.zeros((h, w), dtype=np.float32)

                final_mask = _condition_mask_for_sec(
                    raw_mask=raw_mask,
                    rgb_u8=rgb_u8,
                    sec_binarize=bool(sec_binarize),
                    threshold=float(threshold),
                    min_island_area=int(min_island_area),
                    fill_pinholes_px=int(fill_pinholes_px),
                    edge_grow_px=int(edge_grow_px),
                    edge_refine=str(edge_refine),
                    feather_px=int(feather_px),
                    invert_mask=bool(invert_mask),
                    birefnet_model=str(birefnet_model),
                )

                orig_f32 = rgb_u8.astype(np.float32) / 255.0
                if str(painted_area) == "fill":
                    m3 = final_mask[:, :, None]
                    out_img_f32 = orig_f32 * (1.0 - m3) + 0.5 * m3
                else:
                    out_img_f32 = orig_f32.copy()

                if float(final_mask.max()) > 1e-4:
                    m3 = final_mask[:, :, None]
                    prompt_f32 = orig_f32 * m3 + 1.0 * (1.0 - m3)
                else:
                    prompt_f32 = orig_f32.copy()

                idp_f32 = _render_id_preview_frame(
                    orig_f32,
                    [(0, final_mask)] if float(final_mask.max()) > 1e-4 else [],
                    exclude_mask=exc_m if float(exc_m.max()) > 1e-4 else None,
                )
                if str(overlay_style) == "id_labels":
                    overlay_f32 = idp_f32
                else:
                    overlay_f32 = _render_mask_overlay_frame(orig_f32, final_mask, str(overlay_style), decontaminate=decontam)

                prev_tc = _LIVE_TRACK_CACHE.get(nid)
                if prev_tc is not None:
                    ui_objects = [
                        {
                            "id": int(o["id"]),
                            "label": str(o["label"]),
                            "source": str(o["source"]),
                            "frame_hits": int(o["frame_hits"]),
                        }
                        for o in (prev_tc.get("objects") or [])
                    ]

                img_t = torch.from_numpy(out_img_f32[None, ...])
                orig_t = torch.from_numpy(orig_f32[None, ...])
                prompt_t = torch.from_numpy(prompt_f32[None, ...])
                mask_t = torch.from_numpy(final_mask[None, ...])
                overlay_t = torch.from_numpy(overlay_f32[None, ...])
                exc_mask_t = torch.from_numpy(exc_m[None, ...])
                id_preview_t = torch.from_numpy(idp_f32[None, ...])

            return {
                "ui": {
                    "fme_state": [
                        {
                            "node_id": nid,
                            "has_wired": bool(images is not None),
                            "has_sam3_wired": bool(sam3_model is not None),
                            "frame_count": int(total_frames),
                            "frame_index": int(idx),
                            "width": int(w),
                            "height": int(h),
                            "mask_file": str(mask_file or ""),
                            "keyframe_count": len(kf_files),
                            "exclude_count": len(exc_files),
                            "empty_count": len(empty_set),
                            "video_mode": str(video_mode),
                            "objects": ui_objects,
                        }
                    ]
                },
                "result": (
                    img_t,
                    mask_t,
                    int(idx),
                    orig_t,
                    int(w),
                    int(h),
                    prompt_t,
                    overlay_t,
                    exc_mask_t,
                    id_preview_t,
                ),
            }
        finally:
            if bool(free_vram):
                freed = _free_ai_vram(sam3_model=sam3_model, sam3_clip=sam3_clip)
                if freed:
                    print(f"[FrameMaskEditor] Freed VRAM: {', '.join(freed)}")


# ---------------------------------------------------------------------------
# PromptServer HTTP Endpoints (Live Scrubbing, SAM 3 AI Assist, BiRefNet, Save)
# ---------------------------------------------------------------------------

def _resolve_route_frame_u8(
    node_id: str,
    use_wired: bool,
    media_file: str,
    source_mode: str,
    index: int,
) -> Optional[np.ndarray]:
    if use_wired and node_id in _LIVE_NODE_CACHE and _LIVE_NODE_CACHE[node_id].get("frames_u8") is not None:
        frames_u8 = _LIVE_NODE_CACHE[node_id]["frames_u8"]
        idx = max(0, min(int(index), frames_u8.shape[0] - 1))
        return frames_u8[idx]
    path = _resolve_media_path(media_file, source_mode)
    if path is not None:
        try:
            rgb_u8, _, _ = _load_media_frame_rgb_alpha(path, int(index))
            return rgb_u8
        except Exception:
            return None
    return None


def _scan_best_frame_from_path(path: str, max_scan: int = 160) -> dict:
    """Fast disk scanner that samples up to max_scan frames to find the sharpest low-motion anchor frame."""
    ext = os.path.splitext(path)[1].lower()
    if ext in VIDEO_EXTS and ext != ".gif":
        cap = cv2.VideoCapture(path)
        if not cap.isOpened():
            return {"best_frame": 0, "score": 1.0, "top_frames": [0], "frame_count": 1}
        try:
            total = max(1, int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 1))
            if total <= 1:
                return {"best_frame": 0, "score": 1.0, "top_frames": [0], "frame_count": total}
            step = max(1, int(np.ceil(total / float(max_scan))))
            indices = list(range(0, total, step))
            if indices[-1] != total - 1:
                indices.append(total - 1)
            grays = []
            sharp_vals = []
            valid_indices = []
            for idx in indices:
                cap.set(cv2.CAP_PROP_POS_FRAMES, idx)
                ok, bgr = cap.read()
                if not ok or bgr is None:
                    continue
                h, w = bgr.shape[:2]
                scale = min(1.0, 360.0 / float(max(h, w)))
                if scale < 1.0:
                    small = cv2.resize(bgr, (max(32, int(round(w * scale))), max(32, int(round(h * scale)))), interpolation=cv2.INTER_AREA)
                else:
                    small = bgr
                gray = cv2.cvtColor(small, cv2.COLOR_BGR2GRAY)
                grays.append(gray)
                sharp_vals.append(float(cv2.Laplacian(gray, cv2.CV_32F).var()))
                valid_indices.append(idx)
        finally:
            cap.release()
        if not valid_indices:
            return {"best_frame": 0, "score": 1.0, "top_frames": [0], "frame_count": 1}
        motion_vals = []
        for i in range(len(grays)):
            diffs = []
            if i > 0:
                diffs.append(float(np.mean(np.abs(grays[i].astype(np.float32) - grays[i - 1].astype(np.float32)))))
            if i + 1 < len(grays):
                diffs.append(float(np.mean(np.abs(grays[i + 1].astype(np.float32) - grays[i].astype(np.float32)))))
            motion_vals.append(float(np.mean(diffs)) if diffs else 0.0)
        s_arr = np.array(sharp_vals, dtype=np.float32)
        m_arr = np.array(motion_vals, dtype=np.float32)
        s_norm = (s_arr - s_arr.min()) / max(1e-5, float(s_arr.max() - s_arr.min()))
        m_norm = 1.0 - ((m_arr - m_arr.min()) / max(1e-5, float(m_arr.max() - m_arr.min())))
        scores = 0.65 * s_norm + 0.35 * m_norm
        order = np.argsort(-scores)
        best_i = int(order[0])
        top = [int(valid_indices[int(k)]) for k in order[:5]]
        return {
            "best_frame": int(valid_indices[best_i]),
            "score": round(float(scores[best_i]), 3),
            "top_frames": top,
            "frame_count": total,
        }
    else:
        with Image.open(path) as im:
            n = int(getattr(im, "n_frames", 1) or 1)
            if n <= 1:
                return {"best_frame": 0, "score": 1.0, "top_frames": [0], "frame_count": 1}
            frames = []
            for i in range(n):
                im.seek(i)
                frames.append(np.array(ImageOps.exif_transpose(im).convert("RGB"), dtype=np.uint8))
        return _compute_best_sharpest_frame(np.stack(frames, axis=0), max_scan=max_scan)


def _register_routes():
    if PromptServer is None or web is None or getattr(PromptServer, "instance", None) is None:
        return
    routes = PromptServer.instance.routes

    @routes.get("/frame_mask_editor/list_media")
    async def fme_list_media(request):
        source_mode = request.query.get("source_mode", "input folder")
        files = _list_media_files(source_mode)
        return web.json_response({"files": [f for f in files if f]})

    @routes.post("/frame_mask_editor/prepare_refresh")
    async def fme_prepare_refresh(request):
        global _REFRESH_GLOBAL_SEQ
        try:
            payload = await request.json()
        except Exception:
            payload = {}
        nid = _safe_id(payload.get("node_id", "0"))
        nonce = int(time.time_ns())
        _REFRESH_NONCE[nid] = nonce
        _REFRESH_GLOBAL_SEQ += 1
        return web.json_response({"ok": True, "node_id": nid, "nonce": nonce})

    @routes.get("/frame_mask_editor/ai_status")
    async def fme_ai_status(request):
        node_id = _safe_id(request.query.get("node_id", ""))
        c = _LIVE_NODE_CACHE.get(node_id) or {}
        gw = _GLOBAL_SAM3_CACHE.get("wired") or {}
        has_wired_m = (c.get("sam3_model") is not None) or (gw.get("model") is not None)
        has_wired_c = (c.get("sam3_clip") is not None) or (gw.get("clip") is not None)
        sam3_ckpt = _find_sam3_checkpoint()
        bg_models = _list_bg_removal_models()[1:]
        has_sam3_node = _core_node("SAM3_Detect") is not None
        has_bg_node = _core_node("RemoveBackground") is not None
        tc = _LIVE_TRACK_CACHE.get(node_id)
        track_objs = []
        track_fc = 0
        if tc is not None:
            track_fc = int(tc.get("frame_count", 0))
            track_objs = [
                {
                    "id": int(o["id"]),
                    "label": str(o["label"]),
                    "source": str(o["source"]),
                    "frame_hits": int(o["frame_hits"]),
                }
                for o in (tc.get("objects") or [])
            ]
        return web.json_response({
            "ok": True,
            "has_sam3_node": has_sam3_node,
            "has_sam3_wired": has_wired_m,
            "has_sam3_clip_wired": has_wired_c,
            "sam3_ckpt": sam3_ckpt or "",
            "sam3_ready": bool(has_sam3_node and (has_wired_m or sam3_ckpt)),
            "bg_ready": bool(has_bg_node and len(bg_models) > 0),
            "bg_models": bg_models,
            "track_objects": track_objs,
            "track_frame_count": track_fc,
            "has_track_cache": bool(tc is not None and track_fc > 0),
            "scene_detect": get_scene_detect_status(),
        })

    @routes.get("/frame_mask_editor/media_info")
    async def fme_media_info(request):
        node_id = _safe_id(request.query.get("node_id", ""))
        use_wired = request.query.get("wired", "0") == "1"
        if use_wired and node_id in _LIVE_NODE_CACHE and _LIVE_NODE_CACHE[node_id].get("frames_u8") is not None:
            c = _LIVE_NODE_CACHE[node_id]
            return web.json_response({
                "ok": True,
                "source": "wired",
                "frame_count": c["frame_count"],
                "width": c["width"],
                "height": c["height"],
            })
        media_file = request.query.get("media_file", "")
        source_mode = request.query.get("source_mode", "input folder")
        path = _resolve_media_path(media_file, source_mode)
        if path is None:
            return web.json_response({"ok": False, "frame_count": 1, "width": 0, "height": 0})
        info = _read_media_info(path)
        return web.json_response({"ok": True, "source": "file", **info})

    @routes.get("/frame_mask_editor/frame")
    async def fme_get_frame(request):
        node_id = _safe_id(request.query.get("node_id", ""))
        use_wired = request.query.get("wired", "0") == "1"
        index = int(request.query.get("index", "0") or 0)
        max_dim = int(request.query.get("max_dim", "0") or 0)

        rgb_u8 = _resolve_route_frame_u8(
            node_id, use_wired, request.query.get("media_file", ""), request.query.get("source_mode", "input folder"), index
        )
        if rgb_u8 is None:
            return web.Response(status=404, text="Frame not available")

        im = Image.fromarray(rgb_u8, mode="RGB")
        if max_dim > 0 and max(im.size) > max_dim:
            im.thumbnail((max_dim, max_dim), Image.Resampling.LANCZOS)
        buf = io.BytesIO()
        im.save(buf, format="JPEG", quality=92)
        return web.Response(
            body=buf.getvalue(),
            content_type="image/jpeg",
            headers={"Cache-Control": "no-store"},
        )

    @routes.post("/frame_mask_editor/sam3_pick")
    async def fme_sam3_pick(request):
        import asyncio
        try:
            payload = await request.json()
        except Exception:
            return web.json_response({"ok": False, "error": "Invalid JSON body"}, status=400)

        node_id = _safe_id(payload.get("node_id", "0"))
        use_wired = bool(payload.get("wired", False))
        media_file = str(payload.get("media_file", ""))
        source_mode = str(payload.get("source_mode", "input folder"))
        frame_index = int(payload.get("frame_index", 0) or 0)
        raw_pts = payload.get("points") or []
        raw_neg = payload.get("neg_points") or []
        stroke_mode = str(payload.get("mode", "click")) == "stroke"

        pos_pts = [(float(p[0]), float(p[1])) for p in raw_pts if isinstance(p, (list, tuple)) and len(p) >= 2]
        neg_pts = [(float(p[0]), float(p[1])) for p in raw_neg if isinstance(p, (list, tuple)) and len(p) >= 2]
        if not pos_pts:
            return web.json_response({"ok": False, "error": "No click/stroke coordinates provided"}, status=400)

        rgb_u8 = _resolve_route_frame_u8(node_id, use_wired, media_file, source_mode, frame_index)
        if rgb_u8 is None:
            return web.json_response({"ok": False, "error": "Frame not available — run once or load media"}, status=404)

        def _work():
            t0 = time.perf_counter()
            with _AI_LOCK:
                model, _ = _resolve_sam3_models(node_id, need_clip=False, allow_autoload=True)
                mask_u8 = _sam3_segment_points(model, rgb_u8, pos_pts, neg_pts=neg_pts, stroke_mode=stroke_mode)
            ms = int(round((time.perf_counter() - t0) * 1000.0))
            buf = io.BytesIO()
            Image.fromarray(mask_u8, mode="L").save(buf, format="PNG", compress_level=1)
            return buf.getvalue(), bool(mask_u8.any()), ms

        try:
            loop = asyncio.get_running_loop()
            png_bytes, found, ms = await loop.run_in_executor(None, _work)
        except Exception as err:
            return web.json_response({"ok": False, "error": str(err)}, status=500)

        return web.Response(
            body=png_bytes,
            content_type="image/png",
            headers={
                "Cache-Control": "no-store",
                "X-FME-Found": "1" if found else "0",
                "X-FME-Ms": str(ms),
            },
        )

    @routes.post("/frame_mask_editor/sam3_text")
    async def fme_sam3_text(request):
        import asyncio
        try:
            payload = await request.json()
        except Exception:
            return web.json_response({"ok": False, "error": "Invalid JSON body"}, status=400)

        node_id = _safe_id(payload.get("node_id", "0"))
        use_wired = bool(payload.get("wired", False))
        media_file = str(payload.get("media_file", ""))
        source_mode = str(payload.get("source_mode", "input folder"))
        frame_index = int(payload.get("frame_index", 0) or 0)
        prompt = str(payload.get("prompt", "")).strip()
        threshold = float(payload.get("threshold", 0.65) or 0.65)
        pick_mode = str(payload.get("pick_mode", "all"))

        if not prompt:
            return web.json_response({"ok": False, "error": "Type what to find (e.g. 'face', 'necklace, beads')"}, status=400)

        rgb_u8 = _resolve_route_frame_u8(node_id, use_wired, media_file, source_mode, frame_index)
        if rgb_u8 is None:
            return web.json_response({"ok": False, "error": "Frame not available — run once or load media"}, status=404)

        def _work():
            t0 = time.perf_counter()
            with _AI_LOCK:
                model, clip = _resolve_sam3_models(node_id, need_clip=True, allow_autoload=True)
                mask_u8, count, score = _sam3_segment_text(
                    model, clip, rgb_u8, prompt=prompt, threshold=threshold, pick_mode=pick_mode
                )
            ms = int(round((time.perf_counter() - t0) * 1000.0))
            buf = io.BytesIO()
            Image.fromarray(mask_u8, mode="L").save(buf, format="PNG", compress_level=1)
            return buf.getvalue(), count, score, ms

        try:
            loop = asyncio.get_running_loop()
            png_bytes, count, score, ms = await loop.run_in_executor(None, _work)
        except Exception as err:
            return web.json_response({"ok": False, "error": str(err)}, status=500)

        return web.Response(
            body=png_bytes,
            content_type="image/png",
            headers={
                "Cache-Control": "no-store",
                "X-FME-Count": str(count),
                "X-FME-Score": f"{score:.2f}",
                "X-FME-Ms": str(ms),
            },
        )

    @routes.post("/frame_mask_editor/detect_scene")
    async def fme_detect_scene(request):
        import asyncio
        try:
            payload = await request.json()
        except Exception:
            return web.json_response({"ok": False, "error": "Invalid JSON body"}, status=400)

        node_id = _safe_id(payload.get("node_id", "0"))
        use_wired = bool(payload.get("wired", False))
        media_file = str(payload.get("media_file", ""))
        source_mode = str(payload.get("source_mode", "input folder"))
        frame_index = int(payload.get("frame_index", 0) or 0)
        backend = str(payload.get("backend", "auto") or "auto")
        threshold = float(payload.get("threshold", 0.45) or 0.45)

        rgb_u8 = _resolve_route_frame_u8(node_id, use_wired, media_file, source_mode, frame_index)
        if rgb_u8 is None:
            return web.json_response({"ok": False, "error": "Frame not available — run once or load media"}, status=404)

        detector = _core_node("SAM3_Detect")
        if detector is None or not hasattr(detector, "execute"):
            return web.json_response({"ok": False, "error": "ComfyUI built-in SAM3_Detect node not found"}, status=500)

        def _work():
            with _AI_LOCK:
                model, clip = _resolve_sam3_models(node_id, need_clip=True, allow_autoload=True)
                return run_scene_detect_sam3(
                    rgb_u8=rgb_u8,
                    backend=backend,
                    threshold=threshold,
                    sam3_model=model,
                    sam3_clip=clip,
                    sam3_core_detect_fn=detector.execute,
                    prepare_work_frame_fn=_prepare_sam3_work_frame,
                    frame_digest_fn=_frame_digest,
                    vision_cache_ctx=_sam3_vision_cached,
                    expand_text_fn=_expand_sam3_text,
                    encode_text_fn=_sam3_encode_text,
                )

        try:
            loop = asyncio.get_running_loop()
            res = await loop.run_in_executor(None, _work)
        except Exception as err:
            return web.json_response({"ok": False, "error": str(err)}, status=500)
        return web.json_response(res)

    @routes.post("/frame_mask_editor/name_click")
    async def fme_name_click(request):
        import asyncio
        try:
            payload = await request.json()
        except Exception:
            return web.json_response({"ok": False, "error": "Invalid JSON body"}, status=400)

        node_id = _safe_id(payload.get("node_id", "0"))
        use_wired = bool(payload.get("wired", False))
        media_file = str(payload.get("media_file", ""))
        source_mode = str(payload.get("source_mode", "input folder"))
        frame_index = int(payload.get("frame_index", 0) or 0)
        backend = str(payload.get("backend", "auto") or "auto")
        threshold = float(payload.get("threshold", 0.45) or 0.45)
        try:
            click_x = float(payload.get("x"))
            click_y = float(payload.get("y"))
        except Exception:
            return web.json_response({"ok": False, "error": "Missing click x/y coordinates"}, status=400)

        rgb_u8 = _resolve_route_frame_u8(node_id, use_wired, media_file, source_mode, frame_index)
        if rgb_u8 is None:
            return web.json_response({"ok": False, "error": "Frame not available — run once or load media"}, status=404)

        detector = _core_node("SAM3_Detect")
        if detector is None or not hasattr(detector, "execute"):
            return web.json_response({"ok": False, "error": "ComfyUI built-in SAM3_Detect node not found"}, status=500)

        def _work():
            with _AI_LOCK:
                model, clip = _resolve_sam3_models(node_id, need_clip=True, allow_autoload=True)
                return run_name_click_sam3(
                    rgb_u8=rgb_u8,
                    click_x=click_x,
                    click_y=click_y,
                    backend=backend,
                    threshold=threshold,
                    sam3_model=model,
                    sam3_clip=clip,
                    sam3_segment_points_fn=_sam3_segment_points,
                    sam3_core_detect_fn=detector.execute,
                    prepare_work_frame_fn=_prepare_sam3_work_frame,
                    frame_digest_fn=_frame_digest,
                    vision_cache_ctx=_sam3_vision_cached,
                    expand_text_fn=_expand_sam3_text,
                    encode_text_fn=_sam3_encode_text,
                )

        try:
            loop = asyncio.get_running_loop()
            res = await loop.run_in_executor(None, _work)
        except Exception as err:
            return web.json_response({"ok": False, "error": str(err)}, status=500)
        return web.json_response(res)

    @routes.get("/frame_mask_editor/detect_mask")
    async def fme_detect_mask(request):
        scan_id = str(request.query.get("scan_id", "")).strip()
        try:
            item_id = int(request.query.get("item_id", "-1"))
        except Exception:
            return web.Response(status=400, text="Invalid item_id")
        mask_u8 = get_cached_detect_mask(scan_id, item_id)
        if mask_u8 is None:
            return web.Response(status=404, text="Detection scan expired — click Detect again")
        buf = io.BytesIO()
        Image.fromarray(mask_u8, mode="L").save(buf, format="PNG", compress_level=1)
        return web.Response(
            body=buf.getvalue(),
            content_type="image/png",
            headers={"Cache-Control": "no-store"},
        )

    @routes.post("/frame_mask_editor/birefnet_pick")
    async def fme_birefnet_pick(request):
        import asyncio
        try:
            payload = await request.json()
        except Exception:
            return web.json_response({"ok": False, "error": "Invalid JSON body"}, status=400)

        node_id = _safe_id(payload.get("node_id", "0"))
        use_wired = bool(payload.get("wired", False))
        media_file = str(payload.get("media_file", ""))
        source_mode = str(payload.get("source_mode", "input folder"))
        frame_index = int(payload.get("frame_index", 0) or 0)
        target = str(payload.get("target", "subject")).lower()
        model_name = str(payload.get("model_name", "auto"))

        rgb_u8 = _resolve_route_frame_u8(node_id, use_wired, media_file, source_mode, frame_index)
        if rgb_u8 is None:
            return web.json_response({"ok": False, "error": "Frame not available — run once or load media"}, status=404)

        def _work():
            t0 = time.perf_counter()
            with _AI_LOCK:
                matte = _get_birefnet_matte(rgb_u8, model_choice=model_name)
            if target == "background":
                matte = 1.0 - matte
            u8 = np.clip(np.round(matte * 255.0), 0, 255).astype(np.uint8)
            ms = int(round((time.perf_counter() - t0) * 1000.0))
            buf = io.BytesIO()
            Image.fromarray(u8, mode="L").save(buf, format="PNG", compress_level=1)
            return buf.getvalue(), ms

        try:
            loop = asyncio.get_running_loop()
            png_bytes, ms = await loop.run_in_executor(None, _work)
        except Exception as err:
            return web.json_response({"ok": False, "error": str(err)}, status=500)

        return web.Response(
            body=png_bytes,
            content_type="image/png",
            headers={
                "Cache-Control": "no-store",
                "X-FME-Ms": str(ms),
            },
        )

    @routes.post("/frame_mask_editor/free_vram")
    async def fme_free_vram(request):
        import asyncio
        try:
            payload = await request.json()
        except Exception:
            payload = {}
        node_id = _safe_id(payload.get("node_id", "0"))

        def _work():
            with _AI_LOCK:
                c = _LIVE_NODE_CACHE.get(node_id) or {}
                return _free_ai_vram(c.get("sam3_model"), c.get("sam3_clip"))

        loop = asyncio.get_running_loop()
        freed = await loop.run_in_executor(None, _work)
        return web.json_response({"ok": True, "freed": freed})

    @routes.get("/frame_mask_editor/mask")
    async def fme_get_mask(request):
        node_id = _safe_id(request.query.get("node_id", ""))
        mask_file = request.query.get("mask_file", "")
        index = int(request.query.get("index", "0") or 0)
        fallback_wired = request.query.get("fallback_wired", "1") == "1"

        mpath = _resolve_mask_path(mask_file)
        if mpath is not None:
            with open(mpath, "rb") as f:
                return web.Response(
                    body=f.read(),
                    content_type="image/png",
                    headers={"Cache-Control": "no-store"},
                )

        if fallback_wired and node_id in _LIVE_NODE_CACHE:
            imasks = _LIVE_NODE_CACHE[node_id].get("input_masks")
            if imasks is not None and imasks.shape[0] > 0:
                idx = max(0, min(index, imasks.shape[0] - 1))
                u8 = np.clip(imasks[idx] * 255.0, 0, 255).astype(np.uint8)
                buf = io.BytesIO()
                Image.fromarray(u8, mode="L").save(buf, format="PNG")
                return web.Response(
                    body=buf.getvalue(),
                    content_type="image/png",
                    headers={"Cache-Control": "no-store"},
                )

        return web.Response(status=404, text="No mask")

    @routes.post("/frame_mask_editor/save_mask")
    async def fme_save_mask(request):
        reader = await request.post()
        node_id = _safe_id(reader.get("node_id", "0"))
        frame_index = int(reader.get("frame_index", "0") or 0)
        mask_field = reader.get("mask")
        if mask_field is None:
            return web.json_response({"ok": False, "error": "Missing mask file"}, status=400)
        data = mask_field.file.read()
        with Image.open(io.BytesIO(data)) as im:
            gray = im.convert("L")
            ts = int(time.time() * 1000)
            fname = f"fme_n{node_id}_f{frame_index}_{ts}.png"
            out_path = os.path.join(_mask_storage_dir(), fname)
            gray.save(out_path, format="PNG")
            w, h = gray.size
        return web.json_response({"ok": True, "mask_file": fname, "width": w, "height": h})

    @routes.post("/frame_mask_editor/upload")
    async def fme_upload_media(request):
        reader = await request.post()
        file_field = reader.get("file")
        if file_field is None:
            return web.json_response({"ok": False, "error": "Missing file"}, status=400)
        raw_name = os.path.basename(file_field.filename or "upload.png")
        safe_name = re.sub(r"[^a-zA-Z0-9_.\-\s]+", "_", raw_name).strip() or "upload.png"
        in_dir, _, _ = _get_dirs()
        target = os.path.join(in_dir, safe_name)
        stem, ext = os.path.splitext(safe_name)
        counter = 1
        while os.path.exists(target):
            target = os.path.join(in_dir, f"{stem}_{counter}{ext}")
            counter += 1
        with open(target, "wb") as f:
            f.write(file_field.file.read())
        rel = os.path.basename(target)
        info = _read_media_info(target)
        return web.json_response({"ok": True, "media_file": rel, **info})

    @routes.get("/frame_mask_editor/best_frame")
    async def fme_best_frame(request):
        import asyncio
        node_id = _safe_id(request.query.get("node_id", ""))
        use_wired = request.query.get("wired", "0") == "1"
        media_file = request.query.get("media_file", "")
        source_mode = request.query.get("source_mode", "input folder")

        def _work():
            t0 = time.perf_counter()
            if use_wired and node_id in _LIVE_NODE_CACHE and _LIVE_NODE_CACHE[node_id].get("frames_u8") is not None:
                res = _compute_best_sharpest_frame(_LIVE_NODE_CACHE[node_id]["frames_u8"])
            else:
                path = _resolve_media_path(media_file, source_mode)
                if path is None:
                    return None
                res = _scan_best_frame_from_path(path)
            res["ms"] = int(round((time.perf_counter() - t0) * 1000.0))
            return res

        try:
            loop = asyncio.get_running_loop()
            res = await loop.run_in_executor(None, _work)
        except Exception as err:
            return web.json_response({"ok": False, "error": str(err)}, status=500)

        if res is None:
            return web.json_response({"ok": False, "error": "No cached video or media file to scan"}, status=404)
        return web.json_response({"ok": True, **res})

    @routes.post("/frame_mask_editor/track_clip")
    async def fme_track_clip(request):
        import asyncio
        try:
            payload = await request.json()
        except Exception:
            return web.json_response({"ok": False, "error": "Invalid JSON body"}, status=400)

        node_id = _safe_id(payload.get("node_id", "0"))
        use_wired = bool(payload.get("wired", False))
        media_file = str(payload.get("media_file", ""))
        source_mode = str(payload.get("source_mode", "input folder"))
        frame_index = int(payload.get("frame_index", 0) or 0)
        mask_file = str(payload.get("mask_file", ""))
        raw_kfs = payload.get("keyframe_masks", "")
        raw_excs = payload.get("exclude_masks", "")
        empty_frames = str(payload.get("empty_frames", ""))
        pos_prompt = " ".join(str(payload.get("track_new_prompt", "") or "").split())
        exc_prompt = " ".join(str(payload.get("exclude_prompt", "") or "").split())
        exclude_mode = str(payload.get("exclude_mode", "track_distractor_safe") or "track_distractor_safe")
        track_det_threshold = float(payload.get("track_det_threshold", 0.45) or 0.45)
        max_objects = int(payload.get("max_objects", 12) or 12)
        detect_interval = int(payload.get("detect_interval", 2) or 2)
        mask_combine_mode = str(payload.get("mask_combine_mode", "replace_with_painted") or "replace_with_painted")
        threshold = float(payload.get("threshold", 0.50) or 0.50)
        min_island_area = int(payload.get("min_island_area", 64) or 0)
        fill_pinholes_px = int(payload.get("fill_pinholes_px", 32) or 0)
        edge_refine = str(payload.get("edge_refine", "smooth_edges") or "smooth_edges")
        birefnet_model = str(payload.get("birefnet_model", "auto") or "auto")
        force_rerun = bool(payload.get("force", False))

        kf_files = _parse_keyframe_masks(json.dumps(raw_kfs) if isinstance(raw_kfs, dict) else str(raw_kfs or ""))
        if not kf_files and mask_file.strip():
            kf_files = {max(0, frame_index): mask_file.strip()}
        exc_files = _parse_keyframe_masks(json.dumps(raw_excs) if isinstance(raw_excs, dict) else str(raw_excs or ""))

        def _work():
            t0 = time.perf_counter()
            wired_imasks = None
            if use_wired and node_id in _LIVE_NODE_CACHE and _LIVE_NODE_CACHE[node_id].get("frames_u8") is not None:
                c = _LIVE_NODE_CACHE[node_id]
                vid_u8 = c["frames_u8"]
                vid_bhwc = torch.from_numpy(vid_u8.astype(np.float32) / 255.0)
                wired_imasks = c.get("input_masks")
            else:
                path = _resolve_media_path(media_file, source_mode)
                if path is None:
                    raise ValueError("No wired video batch cached and no media file selected.")
                vid_bhwc = _load_all_video_frames_rgb(path)
                vid_u8 = np.clip(vid_bhwc.numpy() * 255.0, 0, 255).astype(np.uint8)

            total_frames, h, w = int(vid_u8.shape[0]), int(vid_u8.shape[1]), int(vid_u8.shape[2])
            if total_frames <= 1:
                raise ValueError("Track Clip needs a multi-frame video (>= 2 frames).")

            empty_set = _parse_empty_frames(empty_frames, total_frames)
            wm_sig = ""
            if wired_imasks is not None:
                wm_sig = f"{wired_imasks.shape}:{float(wired_imasks[::max(1, len(wired_imasks)//3), ::8, ::8].sum()):.2f}"

            track_sig = _build_track_signature(
                total_frames=total_frames,
                h=h,
                w=w,
                vid_u8=vid_u8,
                kf_files=kf_files,
                exc_files=exc_files,
                empty_set=empty_set,
                pos_prompt=pos_prompt,
                exc_prompt=exc_prompt,
                track_det_threshold=track_det_threshold,
                max_objects=max_objects,
                detect_interval=detect_interval,
                mask_combine_mode=mask_combine_mode,
                threshold=threshold,
                min_island_area=min_island_area,
                fill_pinholes_px=fill_pinholes_px,
                edge_refine=edge_refine,
                wired_mask_sig=wm_sig,
                exclude_mode=exclude_mode,
            )

            prev_tc = _LIVE_TRACK_CACHE.get(node_id)
            if (
                not force_rerun
                and prev_tc is not None
                and prev_tc.get("sig") == track_sig
                and int(prev_tc.get("frame_count", 0)) == total_frames
                and int(prev_tc.get("width", 0)) == w
                and int(prev_tc.get("height", 0)) == h
            ):
                ms = int(round((time.perf_counter() - t0) * 1000.0))
                return prev_tc, True, ms

            def _wm_at(fi: int) -> Optional[np.ndarray]:
                if wired_imasks is None or wired_imasks.shape[0] <= 0:
                    return None
                wm = wired_imasks[min(fi, wired_imasks.shape[0] - 1)]
                if wm.shape[0] != h or wm.shape[1] != w:
                    wm = cv2.resize(wm, (w, h), interpolation=cv2.INTER_LINEAR)
                return np.clip(wm, 0.0, 1.0)

            def _comb(pm: Optional[np.ndarray], wm: Optional[np.ndarray]) -> np.ndarray:
                if mask_combine_mode == "input_only":
                    return wm if wm is not None else np.zeros((h, w), dtype=np.float32)
                if mask_combine_mode == "add_to_input":
                    base = wm if wm is not None else np.zeros((h, w), dtype=np.float32)
                    return np.maximum(base, pm) if pm is not None else base
                if mask_combine_mode == "subtract_from_input":
                    base = wm if wm is not None else np.zeros((h, w), dtype=np.float32)
                    return np.clip(base - pm, 0.0, 1.0) if pm is not None else base
                if pm is not None:
                    return pm
                return wm if wm is not None else np.zeros((h, w), dtype=np.float32)

            keyframe_seeds: list[Tuple[int, np.ndarray]] = []
            for k_raw, k_fn in sorted(kf_files.items()):
                ki = max(0, min(int(k_raw), total_frames - 1))
                pm = _load_saved_mask(k_fn, h, w)
                cm = _comb(pm, _wm_at(ki))
                if float(cm.max()) <= 1e-4:
                    continue
                seed_k = _condition_mask_for_sec(
                    raw_mask=cm,
                    rgb_u8=vid_u8[ki],
                    sec_binarize=True,
                    threshold=threshold,
                    min_island_area=min_island_area,
                    fill_pinholes_px=fill_pinholes_px,
                    edge_grow_px=0,
                    edge_refine="smooth_edges" if edge_refine == "smooth_edges" else "none",
                    feather_px=0,
                    invert_mask=False,
                    birefnet_model=birefnet_model,
                )
                if float(seed_k.max()) > 1e-4:
                    keyframe_seeds.append((ki, seed_k))

            if not keyframe_seeds:
                idx0 = max(0, min(frame_index, total_frames - 1))
                wm0 = _wm_at(idx0)
                if wm0 is not None and float(wm0.max()) > 1e-4:
                    keyframe_seeds.append((idx0, (wm0 >= threshold).astype(np.float32)))

            exclude_seeds: list[Tuple[int, np.ndarray]] = []
            for k_raw, k_fn in sorted(exc_files.items()):
                ki = max(0, min(int(k_raw), total_frames - 1))
                em = _load_saved_mask(k_fn, h, w)
                if em is None or float(em.max()) <= 1e-4:
                    continue
                eseed_k = _condition_mask_for_sec(
                    raw_mask=em,
                    rgb_u8=vid_u8[ki],
                    sec_binarize=True,
                    threshold=threshold,
                    min_island_area=min_island_area,
                    fill_pinholes_px=fill_pinholes_px,
                    edge_grow_px=0,
                    edge_refine="smooth_edges" if edge_refine == "smooth_edges" else "none",
                    feather_px=0,
                    invert_mask=False,
                    birefnet_model=birefnet_model,
                )
                if float(eseed_k.max()) > 1e-4:
                    exclude_seeds.append((ki, eseed_k))

            if not keyframe_seeds and not pos_prompt and not exclude_seeds and not exc_prompt:
                raise ValueError("Paint at least one keyframe mask or type an Auto-detect / Exclude prompt before running Track Clip.")

            with _AI_LOCK:
                trk_model, trk_clip = _resolve_sam3_models(
                    node_id,
                    need_clip=bool(pos_prompt or exc_prompt),
                    allow_autoload=True,
                )
                entry = _sam3_track_video_v3(
                    trk_model,
                    vid_bhwc,
                    keyframe_seeds=keyframe_seeds,
                    empty_frames_set=empty_set,
                    exclude_seeds=exclude_seeds,
                    sam3_clip=trk_clip,
                    track_new_prompt=pos_prompt,
                    exclude_prompt=exc_prompt,
                    exclude_mode=exclude_mode,
                    track_det_threshold=track_det_threshold,
                    max_objects=max_objects,
                    detect_interval=detect_interval,
                    track_sig=track_sig,
                )
            _LIVE_TRACK_CACHE[node_id] = entry
            ms = int(round((time.perf_counter() - t0) * 1000.0))
            return entry, False, ms

        try:
            loop = asyncio.get_running_loop()
            entry, cached, ms = await loop.run_in_executor(None, _work)
        except Exception as err:
            return web.json_response({"ok": False, "error": str(err)}, status=500)

        objs_meta = [
            {
                "id": int(o["id"]),
                "label": str(o["label"]),
                "source": str(o["source"]),
                "frame_hits": int(o["frame_hits"]),
            }
            for o in (entry.get("objects") or [])
        ]
        return web.json_response({
            "ok": True,
            "cached": cached,
            "frame_count": int(entry["frame_count"]),
            "width": int(entry["width"]),
            "height": int(entry["height"]),
            "objects": objs_meta,
            "has_exclude": bool(entry.get("exclude_packed") is not None),
            "exclude_warnings": list(entry.get("exclude_warnings") or []),
            "ms": ms,
        })

    @routes.get("/frame_mask_editor/tracked_mask")
    async def fme_tracked_mask(request):
        node_id = _safe_id(request.query.get("node_id", ""))
        index = int(request.query.get("index", "0") or 0)
        include_ids = request.query.get("include_ids", "")
        layer = request.query.get("layer", "include").lower()

        tc = _LIVE_TRACK_CACHE.get(node_id)
        if tc is None:
            return web.Response(status=404, text="No tracked cache for node")

        h = int(tc["height"])
        w = int(tc["width"])
        t_len = int(tc["frame_count"])
        ti = max(0, min(index, t_len - 1))
        objs = tc.get("objects") or []
        wanted = set(_parse_id_filter(include_ids, len(objs)))
        exc_packed = tc.get("exclude_packed")
        exc_m = _unpack_mask_frame(exc_packed, ti, h, w) if exc_packed is not None else None

        buf = io.BytesIO()
        active_ids: list[str] = []

        if layer == "exclude":
            u8 = np.clip((exc_m if exc_m is not None else np.zeros((h, w), dtype=np.float32)) * 255.0, 0, 255).astype(np.uint8)
            Image.fromarray(u8, mode="L").save(buf, format="PNG", compress_level=1)
        elif layer == "id_overlay":
            rgba = np.zeros((h, w, 4), dtype=np.uint8)
            k3 = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3))
            for o in objs:
                oid = int(o["id"])
                if oid not in wanted:
                    continue
                m = _unpack_mask_frame(o["packed"], ti, h, w)
                if exc_m is not None:
                    m = np.clip(m - exc_m, 0.0, 1.0)
                bm = (m >= 0.5).astype(np.uint8)
                if not bm.any():
                    continue
                active_ids.append(str(oid))
                col = ID_PALETTE_RGB[oid % len(ID_PALETTE_RGB)]
                edge = cv2.morphologyEx(bm, cv2.MORPH_GRADIENT, k3) > 0
                fill = bm > 0
                rgba[fill, 0] = col[0]
                rgba[fill, 1] = col[1]
                rgba[fill, 2] = col[2]
                rgba[fill, 3] = 105
                rgba[edge, 0] = col[0]
                rgba[edge, 1] = col[1]
                rgba[edge, 2] = col[2]
                rgba[edge, 3] = 235
            if exc_m is not None:
                eb = (exc_m >= 0.5).astype(np.uint8)
                if eb.any():
                    eedge = cv2.morphologyEx(eb, cv2.MORPH_GRADIENT, k3) > 0
                    efill = eb > 0
                    rgba[efill, 0] = 235
                    rgba[efill, 1] = 68
                    rgba[efill, 2] = 78
                    rgba[efill, 3] = 95
                    rgba[eedge, 0] = 255
                    rgba[eedge, 1] = 110
                    rgba[eedge, 2] = 118
                    rgba[eedge, 3] = 230
            Image.fromarray(rgba, mode="RGBA").save(buf, format="PNG", compress_level=1)
        else:
            pos = np.zeros((h, w), dtype=np.float32)
            for o in objs:
                oid = int(o["id"])
                if oid not in wanted:
                    continue
                m = _unpack_mask_frame(o["packed"], ti, h, w)
                if float(m.max()) > 0.25:
                    active_ids.append(str(oid))
                    pos = np.maximum(pos, m)
            if exc_m is not None:
                pos = np.clip(pos - exc_m, 0.0, 1.0)
            u8 = np.clip(pos * 255.0, 0, 255).astype(np.uint8)
            Image.fromarray(u8, mode="L").save(buf, format="PNG", compress_level=1)

        return web.Response(
            body=buf.getvalue(),
            content_type="image/png",
            headers={
                "Cache-Control": "no-store",
                "X-FME-Active-Ids": ",".join(active_ids),
            },
        )

    @routes.post("/frame_mask_editor/preview_polish")
    async def fme_preview_polish(request):
        import asyncio
        reader = await request.post()
        node_id = _safe_id(reader.get("node_id", "0"))
        use_wired = str(reader.get("wired", "0")) in ("1", "true", "True")
        media_file = str(reader.get("media_file", ""))
        source_mode = str(reader.get("source_mode", "input folder"))
        frame_index = int(reader.get("frame_index", "0") or 0)
        edge_refine = str(reader.get("edge_refine", "smooth_edges") or "smooth_edges")
        sec_binarize = str(reader.get("sec_binarize", "1")) in ("1", "true", "True")
        threshold = float(reader.get("threshold", "0.50") or 0.50)
        min_island_area = int(reader.get("min_island_area", "64") or 0)
        fill_pinholes_px = int(reader.get("fill_pinholes_px", "32") or 0)
        edge_grow_px = int(reader.get("edge_grow_px", "0") or 0)
        feather_px = int(reader.get("feather_px", "0") or 0)
        birefnet_model = str(reader.get("birefnet_model", "auto") or "auto")
        mask_field = reader.get("mask")
        if mask_field is None:
            return web.json_response({"ok": False, "error": "Missing mask PNG"}, status=400)
        raw_bytes = mask_field.file.read()

        rgb_u8 = _resolve_route_frame_u8(node_id, use_wired, media_file, source_mode, frame_index)
        if rgb_u8 is None:
            return web.json_response({"ok": False, "error": "Frame not available"}, status=404)

        def _work():
            t0 = time.perf_counter()
            h, w = int(rgb_u8.shape[0]), int(rgb_u8.shape[1])
            with Image.open(io.BytesIO(raw_bytes)) as im:
                gray = im.convert("L")
                if gray.size != (w, h):
                    gray = gray.resize((w, h), Image.Resampling.BILINEAR)
                raw_m = np.array(gray, dtype=np.float32) / 255.0
            with _AI_LOCK:
                polished = _condition_mask_for_sec(
                    raw_mask=raw_m,
                    rgb_u8=rgb_u8,
                    sec_binarize=sec_binarize,
                    threshold=threshold,
                    min_island_area=min_island_area,
                    fill_pinholes_px=fill_pinholes_px,
                    edge_grow_px=edge_grow_px,
                    edge_refine=edge_refine,
                    feather_px=feather_px,
                    invert_mask=False,
                    birefnet_model=birefnet_model,
                )
            u8 = np.clip(np.round(polished * 255.0), 0, 255).astype(np.uint8)
            ms = int(round((time.perf_counter() - t0) * 1000.0))
            buf = io.BytesIO()
            Image.fromarray(u8, mode="L").save(buf, format="PNG", compress_level=1)
            return buf.getvalue(), ms

        try:
            loop = asyncio.get_running_loop()
            png_bytes, ms = await loop.run_in_executor(None, _work)
        except Exception as err:
            return web.json_response({"ok": False, "error": str(err)}, status=500)

        return web.Response(
            body=png_bytes,
            content_type="image/png",
            headers={
                "Cache-Control": "no-store",
                "X-FME-Ms": str(ms),
            },
        )


_register_routes()

NODE_CLASS_MAPPINGS = {
    "FrameMaskEditor": FrameMaskEditor,
}

NODE_DISPLAY_NAME_MAPPINGS = {
    "FrameMaskEditor": "Frame Select & Precision Mask Editor",
}
