# ComfyUI-FrameMaskEditor (v3.4.0)

An AusBoss-styled **Frame Selector, Precision VFX Mask Editor, SAM-Verified Scene Object Detector & Dynamic SAM 3.1 Multi-Keyframe Video Tracker** custom node for ComfyUI — engineered for `SeCVideoSegmentation` (`input_mask` + `annotation_frame_idx`), **MatAnyone 2** fine-strand matting, and studio-grade standalone dynamic video masking with zero extra pip dependencies.

## Latest in v3.4.0
1. **Automatic Low-RAM Wired-Output Optimization (−94% RAM, ~5.9× Faster in `sam3_track_video`):** Inspects ComfyUI's live `PROMPT` graph alongside a hidden optional `wired_outputs` input (auto-synced by JS across `Reroute`, bypassed nodes, and `SetNode → GetNode`, ignoring muted nodes) so unwired heavy video outputs (`image`, `original`, `prompt_image`, `mask_overlay`, `exclude_mask`, `id_preview`) skip float32 rendering and emit tiny 4–12 byte placeholders. Plugging in or unmuting a preview later auto-invalidates `IS_CHANGED` and rebuilds instantly from `_LIVE_TRACK_CACHE` with zero SAM 3 re-tracking.
2. **Zero-Copy Tensor Reuse & Pre-Allocation (Zero 2× Spike):** Reuses incoming `images` directly when `image`/`original` are wired (`keep picture`), shares a single tensor when `overlay_style = "id_labels"` drives both `mask_overlay` and `id_preview`, and replaces `list.append` + `np.stack` with pre-allocated arrays and frame-by-frame `float32 → uint8` conversion (73f `1024×1792` mask-only drops from ~8.5–16 GB → **~0.50 GB**; 4K drops from ~38–75 GB → **~2.25 GB**).

## Previous Release (v3.3.0)
1. **SAM-Verified Scene Object Detection (`🔍 Detect` in Modal — `scene_detect.py`):** Inspects the active frame with your choice of local vision backend (**`⚡ Fast (F2)`** `Florence-2-large-ft` via native ModelPatcher or **`🧠 Smart (Qwen)`** `Qwen3-VL-8B-Instruct` 4-bit NF4 with automatic unload before SAM 3) and immediately tests and scores every candidate phrase against **SAM 3** using the cached frame vision backbone. Only exact phrases SAM 3 recognizes are displayed as interactive floating canvas pills (`label · score`).
2. **Click-to-Name Reverse Lookup (`🏷 Name` Tool):** Click any detail on the canvas to run a SAM 3 point-pick, crop around the object, query the VLM for candidate descriptors, and rank the exact highest-scoring SAM 3 label by recall, IoU, and SAM confidence — then apply the cached mask (`<20 ms`) or send the verified phrase directly into **Text Find / SAM 3 Video Track**.
3. **3 New Server Routes & Unified VRAM Cleanup:** Added `POST /frame_mask_editor/detect_scene`, `POST /frame_mask_editor/name_click`, and `POST /frame_mask_editor/detect_mask`, exposed backend discovery in `/ai_status`, and hooked Florence-2 / Qwen3-VL cleanup into `🧹 VRAM`.

## Previous Release (v3.2.0)
1. **One-Click Selective Input Video Refresh (`↻ Refresh` on Node Card & `↻ Video` in Modal):** Queues **only** the upstream `images` (and optional `mask`) chain directly into this `FrameMaskEditor` node (`OUTPUT_NODE = True`, resolving KJNodes `GetNode`/`SetNode` virtual links automatically) without triggering downstream samplers, video trackers, or render outputs.
2. **Instant Cache-Only Fast Path:** Forces lightweight `single_seed_frame` + `edge_refine = none` execution during refresh, omits heavy `sam3_model`/`sam3_clip` loaders while preserving already-cached SAM 3 pointers in `_LIVE_NODE_CACHE`, bumps a per-node `/frame_mask_editor/prepare_refresh` nonce in `IS_CHANGED`, and automatically updates live preview frames, frame count, and modal scrubber bounds.
3. **Auto-Queue Prompt on Editor Open:** Clicking **Open Mask Editor** on an uncached wired video now offers one-click upstream video caching before opening the modal instead of blocking with a dead-end alert.

## Previous Release (v3.1.0)
1. **Mode-First UI Segregation (Node Card & Full-Screen Modal):** Prominent top-level **`🎯 Single Frame (SeC / MatAnyone)` | `🎬 SAM 3.1 Video Track`** switcher hides video-tracking clutter in Single Frame mode and tucks Exclude Distractors + Object ID pills into a collapsible sub-drawer in Video Track mode.
2. **Dual `● Include (+)` / `● Exclude (−)` Layers in Both Modes:** Paint positive subject masks (`Slot 1: mask`) and negative holdout/distractor mattes (`Slot 8: exclude_mask`) inside a single node in both Single Frame and Video Track modes, with NLE-style bottom timeline/object docking and sidebar PNG Import/Export.
3. **3-Layer Safe Exclude Tracking Guards (`exclude_mode`):** Switch between `track_distractor_safe` (auto-clamps high-overlap negative strokes to local-only and rejects runaway/subject-colliding exclude tracks) and `local_frames_only`, backed by race-free frame load buffers and stale-ID fallback protection.
4. **60 FPS GPU-Cached Modal Compositor:** Replaced per-pointermove CPU pixel loops with offscreen GPU tint caches, partial dirty-rect brush updates, `requestAnimationFrame` coalescing, and debounced frame scrubbing.
5. **1:1 SAM Pick Cursor Alignment:** Added a live `ResizeObserver` on the editor stage and per-frame backing-pixel sync so opening/closing contextual toolbars (`SAM Pick`, `LAB Wand`, `Smart Brush`, `Polish`) never offsets pointer coordinates.

## Core Studio Capabilities
- **In-Editor `▶ Track Clip` + Live Scrub-to-Fix:** Bidirectional SAM 3.1 multi-keyframe tracking directly in the modal with shared `_LIVE_TRACK_CACHE` (no double-tracking on Queue Prompt), **`⛔ Empty Break`** stop barriers, **Auto-Detect Arrivals**, clickable **Multi-Object ID Manager** (`track_object_ids` + `Slot 9: id_preview`), and **Temporal Anti-Flicker (`0–5f`)**.
- **9 Precision Tools + AI Assist Bar:** Brush (`B`), Eraser (`E`), **SAM 3 AI Pick (`S`)** (1-click, smart stroke, & Multi-Point `+ / −` Refine), Polygon Roto Pen (`P`), Freehand Lasso (`L`), Flood Fill (`G`), **LAB Color Wand (`W`)**, **Smart Color Brush (`C`)**, Hand/Pan (`H` / `Space`), SAM 3 Text Find, BiRefNet Subject/BG, Live **`✨ Polish`** Before/After split-wipe (`smooth_edges`, `guided_snap`, `guided_thin_snap`, `birefnet_fine_edges`, `grabcut_snap`), and **`⚡ Best Frame`** sharpest-frame scanner.
- **10 Outputs (Backwards-Compatible Slots 0–7 + Appended Slots 8–9):**
  - `0..7`: `image`, `mask`, `frame_index`, `original`, `width`, `height`, `prompt_image`, `mask_overlay` (`red_tint`, `teal_tint`, `green_tint`, `contour_only`, `cutout_dim_bg`, `rgba_embedded`, `id_labels`).
  - `8`: `exclude_mask` (`MASK`) — Separate negative layer / tracked distractor matte.
  - `9`: `id_preview` (`IMAGE`) — Color-coded per-object preview with `ID 0`, `ID 1`, `ID 2` badges.

## Install
```bash
cd ComfyUI/custom_nodes
git clone https://github.com/dhhs05/ComfyUI-FrameMaskEditor.git
```
Restart ComfyUI — no extra `pip install` required (uses built-in `torch`, `numpy`, `cv2`, `PIL`, `aiohttp`).

## Recommended Wiring
```text
# Option 1 — Dynamic SAM 3.1 Multi-Keyframe Video Tracking:
LoadVideo ─────────────────────────► FrameMaskEditor.images  (video_mode = sam3_track_video)
LoadCheckpoint (sam3.1_multiplex) ─► FrameMaskEditor.sam3_model + sam3_clip
                                       ├─ mask         ──► Full (T, H, W) dynamically tracked video mask
                                       ├─ mask_overlay ──► PreviewAnimation QC (or RGBA cutout)
                                       ├─ exclude_mask ──► Tracked occluder / distractor matte
                                       └─ id_preview   ──► Color-coded ID 0 / ID 1 / ID 2 inspection clip

# Option 2 — SeC-4B Hero Seed Frame:
Video ──► FrameMaskEditor.images (video_mode = single_seed_frame, edge_refine = guided_snap, sec_binarize = True)
            ├─ mask        ──► SeCVideoSegmentation.input_mask
            └─ frame_index ──► SeCVideoSegmentation.annotation_frame_idx (tracking_direction = bidirectional)

# Option 3 — MatAnyone 2 Fine Strands / Hair Matting:
Video ──► FrameMaskEditor.images (Smart Brush [C] + guided_thin_snap or birefnet_fine_edges, sec_binarize = False)
            ├─ mask        ──► MatAnyoneMatte.mask
            └─ frame_index ──► MatAnyoneMatte.mask_frame_index
```
