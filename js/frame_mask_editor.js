import { app } from "../../scripts/app.js";
import { api } from "../../scripts/api.js";

const STYLE_ID = "fme-ausboss-editor-style";
const SCRUB_DEAD_ZONE = 3;

const CSS = `
/* ---------- AusBoss Node Card ---------- */
.fme-root {
  box-sizing: border-box;
  width: 100%;
  padding: 6px 2px 4px 2px;
  display: flex;
  flex-direction: column;
  gap: 7px;
  font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  color: #e6f1f4;
  user-select: none;
  -webkit-user-select: none;
}
.fme-card {
  background: #0f1618;
  border: 1px solid #22353b;
  border-radius: 8px;
  padding: 8px 9px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.fme-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}
.fme-label {
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: #7ea0aa;
}
.fme-seg {
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: 1fr;
  background: #0a1012;
  border: 1px solid #1f3338;
  border-radius: 7px;
  padding: 2px;
  gap: 2px;
}
.fme-seg button {
  border: none;
  background: transparent;
  color: #8daeb8;
  font-size: 11px;
  font-weight: 600;
  padding: 5px 6px;
  border-radius: 5px;
  cursor: pointer;
  transition: all 0.12s;
  white-space: nowrap;
}
.fme-seg button:hover { color: #e6f1f4; }
.fme-seg button.on {
  background: #149e93;
  color: #061416;
  font-weight: 700;
}
.fme-select {
  flex: 1;
  min-width: 0;
  height: 26px;
  background: #0a1012;
  color: #e6f1f4;
  border: 1px solid #22353b;
  border-radius: 6px;
  padding: 0 8px;
  font-size: 11px;
  outline: none;
  cursor: pointer;
}
.fme-select:focus { border-color: #2dd4bf; }
.fme-btn {
  height: 26px;
  padding: 0 10px;
  background: #121c1f;
  color: #cfe4ea;
  border: 1px solid #243b42;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.12s;
}
.fme-btn:hover { border-color: #2dd4bf; color: #ffffff; background: #162a30; }
.fme-btn.primary {
  background: #14424d;
  border-color: #2dd4bf;
  color: #ecfeff;
}
.fme-btn.primary:hover { background: #1a5866; }
.fme-btn.icon { padding: 0 7px; font-size: 12px; }
.fme-wired-banner {
  background: #0b1e22;
  border: 1px solid #1f5460;
  border-radius: 6px;
  padding: 4px 6px 4px 8px;
  font-size: 11px;
  color: #7ee8db;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}
.fme-wired-status {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.fme-wired-status.err { color: #fca5a5; }
.fme-wired-refresh {
  flex-shrink: 0;
  height: 22px;
  padding: 0 8px;
  border-radius: 5px;
  border: 1px solid #2dd4bf;
  background: #14424d;
  color: #ecfeff;
  font-size: 10.5px;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.12s;
}
.fme-wired-refresh:hover:not(:disabled) { background: #1a5b6a; color: #ffffff; }
.fme-wired-refresh:disabled { opacity: 0.65; cursor: wait; border-color: #fde047; color: #fde047; }
.fme-preview-wrap {
  position: relative;
  width: 100%;
  height: 186px;
  background: #070b0d;
  border: 1px solid #1f3338;
  border-radius: 7px;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}
.fme-preview-wrap:hover { border-color: #2dd4bf; }
.fme-preview-wrap canvas {
  max-width: 100%;
  max-height: 100%;
  display: block;
}
.fme-preview-hint {
  position: absolute;
  bottom: 5px;
  right: 6px;
  background: rgba(8, 16, 18, 0.78);
  border: 1px solid rgba(45, 212, 191, 0.35);
  color: #9be8df;
  font-size: 10px;
  font-weight: 600;
  padding: 2px 6px;
  border-radius: 4px;
  pointer-events: none;
}
.fme-meta-line {
  text-align: center;
  font-size: 11px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  color: #cfe4ea;
}
.fme-frame-bar {
  display: flex;
  align-items: center;
  gap: 5px;
}
.fme-scrub {
  position: relative;
  flex: 1;
  height: 23px;
  border-radius: 6px;
  background: #0a1012;
  border: 1px solid #1f3338;
  cursor: ew-resize;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 8px;
}
.fme-scrub:hover { border-color: #2b5966; }
.fme-scrub.editing { cursor: text; border-color: #2dd4bf; }
.fme-scrub-fill {
  position: absolute; left: 0; top: 0; bottom: 0;
  background: linear-gradient(90deg, #14424d 0%, #1d6f7d 100%);
  pointer-events: none;
}
.fme-scrub-edge {
  position: absolute; top: 2px; bottom: 2px; width: 2px;
  background: #5eead4; border-radius: 2px; pointer-events: none;
}
.fme-scrub-txt {
  position: relative; z-index: 1; font-size: 11px; font-weight: 600;
  color: #cfe4ea; pointer-events: none;
}
.fme-scrub-num {
  position: relative; z-index: 1; font-size: 11px; font-weight: 700;
  font-variant-numeric: tabular-nums; color: #ffffff; cursor: text;
  padding: 1px 4px; border-radius: 4px;
}
.fme-num-input {
  position: relative; z-index: 2; width: 62px;
  background: #081012; color: #5eead4; border: 1px solid #2dd4bf;
  border-radius: 4px; font-size: 11px; font-weight: 700; padding: 1px 4px;
  outline: none; text-align: right; user-select: text; -webkit-user-select: text;
}
.fme-drawer-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 5px 8px;
  background: #0f1618;
  border: 1px solid #22353b;
  border-radius: 7px;
  cursor: pointer;
  color: #7ee8db;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
.fme-drawer-head:hover { border-color: #2dd4bf; }
.fme-drawer-body {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-top: 4px;
}
.fme-drawer-body.hidden { display: none; }
.fme-pills { display: flex; gap: 4px; width: 100%; }
.fme-pill {
  flex: 1; border: 1px solid #22353b; background: #121c1f; color: #8daeb8;
  font-size: 10.5px; font-weight: 600; padding: 4px 5px; border-radius: 6px;
  cursor: pointer; text-align: center; white-space: nowrap; transition: all 0.12s;
}
.fme-pill:hover { border-color: #2e6775; color: #e6f1f4; }
.fme-pill.active { background: #14424d; border-color: #2dd4bf; color: #ecfeff; }
.fme-chip {
  flex: 1; display: flex; align-items: center; justify-content: center; gap: 5px;
  border: 1px solid #22353b; background: #0a1012; color: #708d96;
  font-size: 10.5px; font-weight: 600; padding: 4px 6px; border-radius: 999px;
  cursor: pointer; white-space: nowrap; transition: all 0.12s;
}
.fme-chip .dot { width: 6px; height: 6px; border-radius: 50%; background: #3a5259; }
.fme-chip.on { background: #14424d; border-color: #2dd4bf; color: #ecfeff; }
.fme-chip.on .dot { background: #5eead4; box-shadow: 0 0 6px #5eead4; }
.fme-grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 5px; }
.fme-actions { display: grid; grid-template-columns: 1.35fr 1fr 0.75fr; gap: 5px; }
.fme-dim { opacity: 0.42; pointer-events: none; }

/* ---------- Full-Screen Precision VFX Mask Editor Modal ---------- */
.fme-modal-bg {
  position: fixed;
  inset: 0;
  z-index: 99999;
  background: #0c1113;
  color: #e6f1f4;
  display: flex;
  flex-direction: column;
  font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  user-select: none;
  -webkit-user-select: none;
}
.fme-m-top {
  height: 46px;
  background: #121c1f;
  border-bottom: 1px solid #22353b;
  padding: 0 12px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-shrink: 0;
}
.fme-m-group {
  display: flex;
  align-items: center;
  gap: 6px;
}
.fme-m-title {
  font-size: 13px;
  font-weight: 700;
  color: #ecfeff;
  margin-right: 6px;
}
.fme-m-btn {
  height: 28px;
  padding: 0 10px;
  border-radius: 6px;
  border: 1px solid #263f47;
  background: #172428;
  color: #d6edf2;
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  white-space: nowrap;
}
.fme-m-btn:hover { border-color: #2dd4bf; color: #ffffff; background: #1d3238; }
.fme-m-btn.active { background: #14424d; border-color: #2dd4bf; color: #5eead4; }
.fme-m-btn.save { background: #0d9488; border-color: #2dd4bf; color: #ffffff; padding: 0 14px; }
.fme-m-btn.save:hover { background: #14b8a6; }
.fme-m-sep { width: 1px; height: 22px; background: #22353b; margin: 0 2px; }
.fme-m-body {
  flex: 1;
  min-height: 0;
  display: flex;
}
.fme-m-tools {
  width: 54px;
  background: #10181b;
  border-right: 1px solid #22353b;
  padding: 10px 6px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}
.fme-tool-btn {
  width: 38px;
  height: 38px;
  border-radius: 8px;
  border: 1px solid transparent;
  background: transparent;
  color: #8daeb8;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1px;
  font-size: 15px;
  transition: all 0.12s;
}
.fme-tool-btn span.k { font-size: 9px; font-weight: 700; opacity: 0.7; }
.fme-tool-btn:hover { background: #162429; color: #ffffff; border-color: #29464f; }
.fme-tool-btn.active { background: #14424d; border-color: #2dd4bf; color: #5eead4; }
.fme-m-stage {
  position: relative;
  flex: 1;
  min-width: 0;
  background: #080c0e;
  overflow: hidden;
  cursor: crosshair;
}
.fme-m-stage canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  display: block;
}
.fme-m-hud {
  position: absolute;
  left: 12px;
  bottom: 10px;
  background: rgba(12, 20, 23, 0.86);
  border: 1px solid #22353b;
  border-radius: 6px;
  padding: 4px 9px;
  font-size: 11px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  color: #9be8df;
  pointer-events: none;
}
.fme-m-poly-bar {
  position: absolute;
  left: 50%;
  bottom: 12px;
  transform: translateX(-50%);
  background: rgba(12, 24, 28, 0.94);
  border: 1px solid #2dd4bf;
  border-radius: 8px;
  padding: 5px 10px;
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 11px;
  color: #ecfeff;
}
.fme-m-poly-bar.hidden { display: none; }
.fme-m-side {
  width: 248px;
  background: #10181b;
  border-left: 1px solid #22353b;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  overflow-y: auto;
  flex-shrink: 0;
}
.fme-m-sec {
  background: #0b1113;
  border: 1px solid #1e3137;
  border-radius: 8px;
  padding: 9px 10px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.fme-m-range-row {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.fme-m-range-head {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  color: #b4d0d8;
}
.fme-m-range-head b {
  font-variant-numeric: tabular-nums;
  color: #5eead4;
}
.fme-m-side input[type="range"] {
  width: 100%;
  accent-color: #2dd4bf;
  cursor: pointer;
}
.fme-swatches { display: flex; gap: 6px; }
.fme-swatch {
  width: 24px; height: 24px; border-radius: 6px; border: 2px solid #22353b; cursor: pointer;
}
.fme-swatch.active { border-color: #ffffff; box-shadow: 0 0 0 1px #2dd4bf; }
.fme-frame-slider-top {
  width: 140px;
  accent-color: #2dd4bf;
  cursor: pointer;
}
/* Contextual LAB Color Wand / Smart Color Brush sub-bar */
.fme-lab-bar {
  min-height: 36px;
  padding: 4px 12px;
  background: #0d171a;
  border-bottom: 1px solid #1f3c44;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 11px;
  color: #cfe4ea;
  flex-shrink: 0;
}
.fme-lab-bar.hidden { display: none; }
.fme-lab-ctl {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.fme-lab-ctl span { color: #8daeb8; font-weight: 600; font-size: 10.5px; }
.fme-lab-ctl b { color: #5eead4; font-variant-numeric: tabular-nums; min-width: 28px; text-align: right; font-size: 11px; }
.fme-lab-ctl input[type="range"] { width: 76px; accent-color: #2dd4bf; cursor: pointer; }
.fme-lab-swatches {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.fme-lab-chip {
  width: 16px;
  height: 16px;
  border-radius: 4px;
  border: 1.5px solid #e6f1f4;
  box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.6);
  display: inline-block;
}
.fme-lab-hint {
  margin-left: auto;
  color: #7ea0aa;
  font-size: 10.5px;
}
/* Live SAM 3 Text Find & BiRefNet AI Assist Bar */
.fme-ai-bar {
  min-height: 38px;
  padding: 4px 12px;
  background: #0a1417;
  border-bottom: 1px solid #1d363e;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 7px;
  font-size: 11px;
  color: #cfe4ea;
  flex-shrink: 0;
}
.fme-ai-sign {
  min-width: 28px;
  height: 25px;
  border-radius: 6px;
  border: 1px solid #2dd4bf;
  background: #12403a;
  color: #5eead4;
  font-size: 14px;
  font-weight: 800;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition: all 0.12s;
}
.fme-ai-sign.sub {
  border-color: #f87171;
  background: #471919;
  color: #fca5a5;
}
.fme-ai-input {
  width: 220px;
  height: 25px;
  padding: 0 8px;
  border-radius: 6px;
  border: 1px solid #243b42;
  background: #070e10;
  color: #f0f9fb;
  font-size: 11px;
  font-weight: 500;
  outline: none;
  user-select: text;
  -webkit-user-select: text;
}
.fme-ai-input:focus {
  border-color: #2dd4bf;
}
.fme-ai-status {
  margin-left: auto;
  font-size: 10.5px;
  font-weight: 600;
  color: #7ea0aa;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.fme-ai-status.busy {
  color: #fde047;
}
.fme-ai-status.ok {
  color: #5eead4;
}
.fme-ai-status.err {
  color: #fca5a5;
}
.fme-m-btn.eye-on {
  background: #14424d;
  border-color: #2dd4bf;
  color: #ecfeff;
}
/* Multi-Keyframe Strip (Modal & Node Card) */
.fme-kf-bar {
  min-height: 32px;
  padding: 4px 12px;
  background: #0b1316;
  border-top: 1px solid #1e3740;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 7px;
  font-size: 11px;
  color: #8daeb8;
  flex-shrink: 0;
}
.fme-ai-bar.hidden { display: none; }
.fme-kf-bar.hidden { display: none; }
.fme-kf-chips {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px;
}
.fme-kf-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 6px;
  border-radius: 999px;
  border: 1px solid #244752;
  background: #102026;
  color: #9ad8d0;
  font-size: 10.5px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  cursor: pointer;
  transition: all 0.12s;
}
.fme-kf-chip:hover { border-color: #2dd4bf; color: #ffffff; }
.fme-kf-chip.active {
  background: #14424d;
  border-color: #5eead4;
  color: #ffffff;
  box-shadow: 0 0 0 1px rgba(94, 234, 212, 0.25);
}
.fme-kf-chip .x {
  font-size: 11px;
  opacity: 0.7;
  padding: 0 2px;
  border-radius: 4px;
}
.fme-kf-chip .x:hover { opacity: 1; background: rgba(239, 68, 68, 0.35); color: #fecaca; }
.fme-card-kf-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
  padding: 2px 2px 0 2px;
}
.fme-track-box {
  background: #0b1417;
  border: 1px solid #1e3b44;
  border-radius: 7px;
  padding: 6px 7px;
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.fme-track-box.hidden { display: none; }
.fme-track-input {
  width: 100%;
  box-sizing: border-box;
  height: 24px;
  padding: 0 7px;
  border-radius: 5px;
  border: 1px solid #243b42;
  background: #070e10;
  color: #f0f9fb;
  font-size: 11px;
  outline: none;
  user-select: text;
  -webkit-user-select: text;
}
.fme-track-input:focus { border-color: #2dd4bf; }
/* ---------- v3.0 Layer Switcher, Empty Breaks, Object ID Pills, Polish & Multi-Point Bars ---------- */
.fme-layer-seg {
  display: inline-flex;
  background: #070d0f;
  border: 1px solid #1f3338;
  border-radius: 6px;
  padding: 2px;
  gap: 2px;
}
.fme-layer-btn {
  border: none;
  background: transparent;
  color: #8daeb8;
  font-size: 10.5px;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 4px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  transition: all 0.12s;
}
.fme-layer-btn:hover { color: #ffffff; }
.fme-layer-btn.inc.on { background: #14424d; color: #5eead4; }
.fme-layer-btn.exc.on { background: #4c191f; color: #fda4af; }
.fme-kf-chip.empty {
  border-color: #7f2b31;
  background: #2b1013;
  color: #fca5a5;
}
.fme-kf-chip.empty.active {
  background: #5c191f;
  border-color: #f87171;
  color: #ffffff;
}
.fme-kf-chip.exc {
  border-color: #7c3b20;
  background: #2a160c;
  color: #fdba74;
}
.fme-kf-chip.exc.active {
  background: #572711;
  border-color: #fb923c;
  color: #ffffff;
}
.fme-m-btn.track {
  background: #0f3f3c;
  border-color: #2dd4bf;
  color: #99f6e4;
}
.fme-m-btn.track:hover { background: #155852; color: #ffffff; }
.fme-m-btn.danger-on {
  background: #5c191f;
  border-color: #f87171;
  color: #fecaca;
}
.fme-obj-bar {
  min-height: 30px;
  padding: 3px 12px;
  background: #071115;
  border-top: 1px solid #1b3640;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 11px;
  color: #9bb8c2;
  flex-shrink: 0;
}
.fme-mode-seg {
  display: inline-flex;
  background: #081012;
  border: 1px solid #22414a;
  border-radius: 7px;
  padding: 2px;
  gap: 2px;
}
.fme-mode-seg button {
  border: none;
  background: transparent;
  color: #8daeb8;
  font-size: 11px;
  font-weight: 700;
  padding: 3px 9px;
  border-radius: 5px;
  cursor: pointer;
  transition: all 0.12s;
  white-space: nowrap;
}
.fme-mode-seg button:hover { color: #ffffff; }
.fme-mode-seg button.on {
  background: #149e93;
  color: #051416;
}
.fme-sub-drawer-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4px 6px;
  border-radius: 5px;
  background: #081013;
  border: 1px solid #1e333a;
  color: #93b7c2;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  cursor: pointer;
}
.fme-sub-drawer-head:hover { border-color: #2dd4bf; color: #ecfeff; }
.fme-sub-drawer-body {
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding-top: 4px;
}
.fme-sub-drawer-body.hidden { display: none; }
.fme-obj-bar.hidden { display: none; }
.fme-obj-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 8px;
  border-radius: 999px;
  border: 1px solid #25414b;
  background: #0f1d22;
  color: #ecfeff;
  font-size: 10.5px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  cursor: pointer;
  transition: all 0.12s;
}
.fme-obj-pill:hover { border-color: #5eead4; }
.fme-obj-pill .odot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}
.fme-obj-pill.off {
  opacity: 0.42;
  text-decoration: line-through;
  background: #091013;
}
.fme-card-obj-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
  padding-top: 2px;
}
.fme-stage-badge {
  position: absolute;
  top: 10px;
  left: 12px;
  z-index: 5;
  padding: 4px 10px;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 700;
  pointer-events: none;
  display: none;
}
.fme-stage-badge.tracked {
  display: block;
  background: rgba(12, 46, 48, 0.92);
  border: 1px solid #2dd4bf;
  color: #99f6e4;
}
.fme-stage-badge.empty {
  display: block;
  background: rgba(76, 18, 24, 0.94);
  border: 1px solid #f87171;
  color: #fecaca;
}
.fme-stage-badge.polish {
  display: block;
  background: rgba(34, 24, 62, 0.94);
  border: 1px solid #a78bfa;
  color: #ddd6fe;
}
.fme-stage-badge.detect {
  display: block;
  background: rgba(14, 42, 56, 0.94);
  border: 1px solid #38bdf8;
  color: #bae6fd;
}
.fme-detect-sel {
  height: 24px;
  padding: 0 6px;
  border-radius: 5px;
  border: 1px solid #24404a;
  background: #081216;
  color: #cfe8ef;
  font-size: 10.5px;
  font-weight: 600;
  outline: none;
  cursor: pointer;
}
.fme-detect-sel:focus { border-color: #38bdf8; }
.fme-m-btn.detect {
  background: #103247;
  border-color: #38bdf8;
  color: #e0f2fe;
}
.fme-m-btn.detect:hover:not(:disabled) { background: #164866; color: #ffffff; }
.fme-detect-bar {
  min-height: 32px;
  padding: 4px 12px;
  background: #08131a;
  border-bottom: 1px solid #1b3a4a;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 11px;
  color: #a9ccd8;
  flex-shrink: 0;
}
.fme-detect-bar.hidden { display: none; }
.fme-det-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 7px;
  border-radius: 999px;
  border: 1px solid #234657;
  background: #0d1f29;
  color: #ecfeff;
  font-size: 10.5px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.12s;
  user-select: none;
}
.fme-det-pill:hover, .fme-det-pill.selected {
  border-color: #38bdf8;
  background: #133142;
  color: #ffffff;
  box-shadow: 0 0 0 1px rgba(56, 189, 248, 0.35);
}
.fme-det-pill .ddot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}
.fme-det-pill .dscore {
  color: #7dd3fc;
  font-size: 10px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.fme-det-pill .dcopy {
  padding: 0 3px;
  border-radius: 3px;
  color: #93c5fd;
  font-size: 10.5px;
  opacity: 0.78;
}
.fme-det-pill .dcopy:hover {
  opacity: 1;
  background: rgba(56, 189, 248, 0.25);
  color: #ffffff;
}
`;

const ID_PALETTE_HEX = [
  "#2dd4bf", "#fb923c", "#a3e635", "#e879f9",
  "#facc15", "#38bdf8", "#f87171", "#a78bfa",
  "#34d399", "#f472b6", "#818cf8", "#fdba74",
];

function parseEmptyFramesStr(raw, maxFrame = 100000) {
  const out = new Set();
  const s = String(raw || "").trim();
  if (!s) return out;
  for (const tok of s.split(/[\s,;]+/)) {
    if (!tok) continue;
    if (tok.includes("-")) {
      const [aRaw, bRaw] = tok.split("-", 2);
      const a = parseInt(aRaw, 10);
      const b = parseInt(bRaw, 10);
      if (Number.isFinite(a) && Number.isFinite(b) && a <= b) {
        const lo = Math.max(0, a);
        const hi = Math.min(maxFrame, b);
        for (let i = lo; i <= hi; i++) out.add(i);
      }
    } else {
      const v = parseInt(tok, 10);
      if (Number.isFinite(v) && v >= 0 && v <= maxFrame) out.add(v);
    }
  }
  return out;
}

function formatEmptyFramesSet(set) {
  const arr = Array.from(set).filter((n) => Number.isFinite(n) && n >= 0).sort((a, b) => a - b);
  if (!arr.length) return "";
  const parts = [];
  let start = arr[0];
  let prev = arr[0];
  for (let i = 1; i < arr.length; i++) {
    if (arr[i] === prev + 1) {
      prev = arr[i];
    } else {
      parts.push(prev - start >= 2 ? `${start}-${prev}` : (prev > start ? `${start},${prev}` : `${start}`));
      start = arr[i];
      prev = arr[i];
    }
  }
  parts.push(prev - start >= 2 ? `${start}-${prev}` : (prev > start ? `${start},${prev}` : `${start}`));
  return parts.join(",");
}

function parseIdFilterStr(raw, objects) {
  const allIds = (objects || []).map((o) => Number(o.id));
  const s = String(raw || "").trim().toLowerCase();
  if (!s || s === "all" || s === "*") return new Set(allIds);
  if (s === "none") return new Set();
  const valid = new Set(allIds);
  const out = new Set();
  for (const tok of s.split(/[\s,;]+/)) {
    const v = parseInt(tok, 10);
    if (Number.isFinite(v) && valid.has(v)) out.add(v);
  }
  return out;
}

function formatIdFilterSet(selectedSet, objects) {
  const allIds = (objects || []).map((o) => Number(o.id)).sort((a, b) => a - b);
  if (!allIds.length) return "";
  const kept = allIds.filter((id) => selectedSet.has(id));
  if (kept.length === allIds.length) return "";
  if (kept.length === 0) return "none";
  return kept.join(",");
}

// ---------------------------------------------------------------------------
// Fast CIELAB Color Space Math (60 FPS Smart Color Brush & LAB Color Wand)
// ---------------------------------------------------------------------------
const SRGB_TO_LIN = new Float32Array(256);
for (let i = 0; i < 256; i++) {
  const c = i / 255.0;
  SRGB_TO_LIN[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function labF(t) {
  return t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16.0 / 116.0;
}

function buildLabCache(rgbaData, width, height) {
  const n = width * height;
  const lab = new Float32Array(n * 3);
  for (let i = 0, p = 0, q = 0; i < n; i++, p += 4, q += 3) {
    const r = SRGB_TO_LIN[rgbaData[p]];
    const g = SRGB_TO_LIN[rgbaData[p + 1]];
    const b = SRGB_TO_LIN[rgbaData[p + 2]];

    const x = (0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047;
    const y = 0.2126729 * r + 0.7151522 * g + 0.0721750 * b;
    const z = (0.0193339 * r + 0.1191920 * g + 0.9503041 * b) / 1.08883;

    const fx = labF(x);
    const fy = labF(y);
    const fz = labF(z);
    lab[q] = 116.0 * fy - 16.0;
    lab[q + 1] = 500.0 * (fx - fy);
    lab[q + 2] = 200.0 * (fy - fz);
  }
  return lab;
}

function sampleMedianLabAndRgb(lab, rgbaData, width, height, cx, cy, radius = 1) {
  const Ls = [], As = [], Bs = [];
  const Rs = [], Gs = [], Bls = [];
  const x0 = Math.max(0, Math.floor(cx) - radius);
  const x1 = Math.min(width - 1, Math.floor(cx) + radius);
  const y0 = Math.max(0, Math.floor(cy) - radius);
  const y1 = Math.min(height - 1, Math.floor(cy) + radius);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const pix = y * width + x;
      const q = pix * 3;
      const p = pix * 4;
      Ls.push(lab[q]); As.push(lab[q + 1]); Bs.push(lab[q + 2]);
      Rs.push(rgbaData[p]); Gs.push(rgbaData[p + 1]); Bls.push(rgbaData[p + 2]);
    }
  }
  if (!Ls.length) return null;
  const mid = (arr) => { arr.sort((u, v) => u - v); return arr[arr.length >> 1]; };
  return {
    lab: [mid(Ls), mid(As), mid(Bs)],
    rgb: [mid(Rs), mid(Gs), mid(Bls)],
  };
}

function minLabDistanceSq(L, a, b, swatches, wL2) {
  let best = Infinity;
  for (let s = 0; s < swatches.length; s++) {
    const sw = swatches[s].lab;
    const dL = L - sw[0];
    const da = a - sw[1];
    const db = b - sw[2];
    const d2 = wL2 * dL * dL + da * da + db * db;
    if (d2 < best) best = d2;
  }
  return best;
}

function ensureStyles() {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = CSS;
  document.head.appendChild(style);
}

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

function hideRealWidget(w) {
  if (!w || w._fmeHidden) return;
  w._fmeHidden = true;
  w.hidden = true;
  w.computeSize = () => [0, -4];
  w.draw = () => {};
  if (w.inputEl) w.inputEl.style.display = "none";
}

function widgetTooltip(node, name, widget = null) {
  const own = widget?.options?.tooltip ?? widget?.tooltip;
  if (typeof own === "string" && own) return own;
  const inputs = node?.constructor?.nodeData?.input;
  const spec = inputs?.required?.[name] ?? inputs?.optional?.[name];
  const text = Array.isArray(spec) ? spec[1]?.tooltip : undefined;
  return typeof text === "string" ? text : "";
}

function setWidgetValue(node, widget, val) {
  if (!widget) return;
  const prev = widget.value;
  widget.value = val;
  if (typeof widget.callback === "function") {
    widget.callback(val, app.canvas, node, [0, 0], null);
  }
  node.onWidgetChanged?.(widget.name, val, prev, widget);
  node.setDirtyCanvas(true, true);
  app.graph?.setDirtyCanvas(true, true);
}

function sanitizeWidgets(node, fallbacks) {
  if (!node?.widgets) return;
  for (const [name, fallback] of Object.entries(fallbacks)) {
    const w = node.widgets.find((item) => item?.name === name);
    if (!w) continue;
    const vals = typeof w.options?.values === "function" ? w.options.values(w) : w.options?.values;
    if (Array.isArray(vals)) {
      if (!vals.includes(w.value)) w.value = fallback;
    } else if (typeof fallback === "boolean") {
      if (typeof w.value !== "boolean") w.value = fallback;
    } else if (typeof fallback === "number") {
      if (w.value === "" || w.value === null || w.value === undefined || !Number.isFinite(Number(w.value))) {
        w.value = fallback;
      }
    } else if (w.value === null || w.value === undefined) {
      w.value = fallback;
    }
  }
}

function makeScrubSlider({
  label,
  getMin,
  getMax,
  hardMin,
  hardMax,
  step,
  isInt,
  formatVal,
  getVal,
  onChange,
  tooltip = "",
}) {
  const wrap = document.createElement("div");
  wrap.className = "fme-scrub";
  const hint = "Drag left/right to scrub (Shift = fine). Double-click anywhere on the bar to type an exact value.";
  wrap.title = tooltip ? `${tooltip}\n\n${hint}` : hint;

  const fill = document.createElement("div");
  fill.className = "fme-scrub-fill";
  const edge = document.createElement("div");
  edge.className = "fme-scrub-edge";
  const txt = document.createElement("span");
  txt.className = "fme-scrub-txt";
  txt.textContent = label;
  const num = document.createElement("span");
  num.className = "fme-scrub-num";
  wrap.append(fill, edge, txt, num);

  let editing = false;
  const curMin = () => (typeof getMin === "function" ? getMin() : getMin);
  const curMax = () => (typeof getMax === "function" ? getMax() : getMax);
  const hMin = () => (hardMin !== undefined ? (typeof hardMin === "function" ? hardMin() : hardMin) : curMin());
  const hMax = () => (hardMax !== undefined ? (typeof hardMax === "function" ? hardMax() : hardMax) : curMax());

  const render = (v) => {
    const mn = curMin();
    const mx = curMax();
    const val = Number.isFinite(Number(v)) ? Number(v) : mn;
    const pct = mx > mn ? clamp(((val - mn) / (mx - mn)) * 100, 0, 100) : 0;
    fill.style.width = `${pct}%`;
    edge.style.left = `calc(${pct}% - 2px)`;
    edge.style.display = pct > 1 ? "block" : "none";
    if (!editing) num.textContent = formatVal(val);
  };

  const openEditor = () => {
    if (editing) return;
    editing = true;
    wrap.classList.add("editing");
    const cur = getVal();
    const inp = document.createElement("input");
    inp.type = "text";
    inp.inputMode = "decimal";
    inp.value = isInt ? String(Math.round(cur)) : String(Number(cur).toFixed(2));
    inp.className = "fme-num-input";
    num.replaceWith(inp);
    inp.focus();
    inp.select();

    let done = false;
    const close = (save) => {
      if (done) return;
      done = true;
      editing = false;
      wrap.classList.remove("editing");
      if (save) {
        const cleaned = String(inp.value ?? "").replace(/[pxf%\s]/gi, "");
        let parsed = isInt ? parseInt(cleaned, 10) : parseFloat(cleaned);
        if (Number.isFinite(parsed)) {
          parsed = clamp(isInt ? Math.round(parsed) : Number(parsed.toFixed(2)), hMin(), hMax());
          onChange(parsed);
        }
      }
      inp.replaceWith(num);
      render(getVal());
    };
    inp.addEventListener("pointerdown", (e) => e.stopPropagation());
    inp.addEventListener("dblclick", (e) => e.stopPropagation());
    inp.addEventListener("blur", () => close(true));
    inp.addEventListener("keydown", (e) => {
      e.stopPropagation();
      if (e.key === "Enter") { e.preventDefault(); close(true); }
      else if (e.key === "Escape") { e.preventDefault(); close(false); }
    });
  };

  let pid = null;
  let startX = 0;
  let startVal = 0;
  let dragged = false;

  wrap.addEventListener("pointerdown", (e) => {
    if (editing || e.button !== 0) return;
    e.stopPropagation();
    pid = e.pointerId;
    startX = e.clientX;
    startVal = getVal();
    dragged = false;
  });
  wrap.addEventListener("pointermove", (e) => {
    if (editing || pid === null || e.pointerId !== pid) return;
    if (!dragged) {
      if (Math.abs(e.clientX - startX) <= SCRUB_DEAD_ZONE) return;
      dragged = true;
      try { wrap.setPointerCapture(e.pointerId); } catch {}
    }
    e.stopPropagation();
    const mn = curMin();
    const mx = curMax();
    let raw;
    if (e.shiftKey) {
      raw = startVal + Math.round((e.clientX - startX) / 6) * step;
      raw = clamp(raw, hMin(), hMax());
    } else {
      const rect = wrap.getBoundingClientRect();
      const t = clamp((e.clientX - rect.left) / Math.max(1, rect.width), 0, 1);
      raw = mn + t * (mx - mn);
      raw = Math.round(raw / step) * step;
      raw = clamp(raw, mn, mx);
    }
    raw = isInt ? Math.round(raw) : Number(raw.toFixed(2));
    onChange(raw);
    render(raw);
  });
  const end = (e) => {
    if (pid === null || e.pointerId !== pid) return;
    if (dragged) { try { wrap.releasePointerCapture(e.pointerId); } catch {} }
    pid = null;
    dragged = false;
  };
  wrap.addEventListener("pointerup", end);
  wrap.addEventListener("pointercancel", end);
  wrap.addEventListener("dblclick", (e) => {
    e.stopPropagation();
    e.preventDefault();
    pid = null;
    dragged = false;
    openEditor();
  });

  return { el: wrap, render };
}

function makeToggleChip(label, onToggle, tooltip = "") {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "fme-chip";
  b.innerHTML = `<span class="dot"></span><span>${label}</span>`;
  if (tooltip) b.title = tooltip;
  b.addEventListener("pointerdown", (e) => e.stopPropagation());
  b.onclick = (e) => { e.stopPropagation(); onToggle(); };
  return b;
}

// ---------------------------------------------------------------------------
// Full-Screen Precision VFX Mask Editor Modal
// ---------------------------------------------------------------------------
function openPrecisionMaskEditor({
  nodeId,
  wired,
  sourceMode,
  mediaFile,
  frameCount,
  initialFrame,
  maskFile,
  videoMode = "single_seed_frame",
  keyframeMasks = {},
  excludeMasks = {},
  emptyFrames = "",
  trackObjectIds = "",
  trackNewPrompt = "",
  excludePrompt = "",
  excludeMode = "track_distractor_safe",
  trackDetThreshold = 0.45,
  maxObjects = 12,
  detectInterval = 2,
  maskCombineMode = "replace_with_painted",
  polishConfig = {},
  birefnetModel = "auto",
  initialTrackObjects = [],
  onRefreshVideo = null,
  onSave,
}) {
  ensureStyles();

  const overlay = document.createElement("div");
  overlay.className = "fme-modal-bg";

  // State
  let curFrame = clamp(initialFrame || 0, 0, Math.max(0, (frameCount || 1) - 1));
  let totalFrames = Math.max(1, frameCount || 1);
  let imgObj = null;
  let imgW = 512;
  let imgH = 512;
  let frameReady = false;
  let curFrameDirty = false;
  let frameLoadSeq = 0;
  let curTrackPrompt = String(trackNewPrompt || "");
  let curExcPrompt = String(excludePrompt || "");

  // SAM-Verified Scene Detection & Click-to-Name state
  let detectBackend = "florence2";
  let detectScanId = "";
  let detectItems = [];
  let detectIsClickLookup = false;
  let detectShowOverlay = true;
  let detectHoverId = -1;
  let detectSelectedId = -1;
  let detectPillHitRects = [];
  let nameClickMode = false;

  // Dual-Layer Keyframe Store: Include (+) & Exclude (-) + Empty Stop Barriers
  const savedKfFiles = {};
  if (keyframeMasks && typeof keyframeMasks === "object") {
    for (const [k, v] of Object.entries(keyframeMasks)) {
      const fi = parseInt(k, 10);
      if (Number.isFinite(fi) && fi >= 0 && typeof v === "string" && v.trim()) {
        savedKfFiles[String(fi)] = v.trim();
      }
    }
  }
  if (!Object.keys(savedKfFiles).length && maskFile && String(maskFile).trim()) {
    savedKfFiles[String(curFrame)] = String(maskFile).trim();
  }
  const kfBuffers = new Map();
  const deletedKfs = new Set();

  const savedExcFiles = {};
  if (excludeMasks && typeof excludeMasks === "object") {
    for (const [k, v] of Object.entries(excludeMasks)) {
      const fi = parseInt(k, 10);
      if (Number.isFinite(fi) && fi >= 0 && typeof v === "string" && v.trim()) {
        savedExcFiles[String(fi)] = v.trim();
      }
    }
  }
  const excBuffers = new Map();
  const deletedExcs = new Set();

  let curVideoMode = videoMode === "sam3_track_video" ? "sam3_track_video" : "single_seed_frame";
  let activeLayer = "include"; // "include" | "exclude"
  let curExcludeMode = excludeMode === "local_frames_only" ? "local_frames_only" : "track_distractor_safe";
  const emptyFramesSet = parseEmptyFramesStr(emptyFrames, Math.max(0, totalFrames - 1));

  // Live Track Clip + Per-Object ID Manager state
  let trackedObjects = Array.isArray(initialTrackObjects) ? initialTrackObjects.slice() : [];
  let selectedObjIds = parseIdFilterStr(trackObjectIds, trackedObjects);
  let trackedViewActive = false;
  let trackedOverlayImg = null;
  let trackedGrayImg = null;
  let trackedFetchSeq = 0;
  let trackedGrayTimer = 0;
  let editedMasksSinceTrack = false;

  // Multi-Point SAM Pick Refine Session state
  let samMultiMode = false;
  let samPosPins = [];
  let samNegPins = [];
  let samPinHistory = [];
  let samCandCanvas = document.createElement("canvas");
  let samCandCtx = samCandCanvas.getContext("2d", { willReadFrequently: true });
  let samCandHasMask = false;

  // Live Edge-Polish Preview state
  let polishActive = false;
  let polishEdgeRefine = String(polishConfig?.edgeRefine || "smooth_edges");
  let polishWipeX = 0.5;
  let isDraggingWipe = false;
  const polishCanvas = document.createElement("canvas");
  const polishCtx = polishCanvas.getContext("2d", { willReadFrequently: true });
  let polishHasResult = false;

  // Full-res backing canvases: maskCanvas = active layer, otherLayerCanvas = inactive layer
  const maskCanvas = document.createElement("canvas");
  const maskCtx = maskCanvas.getContext("2d", { willReadFrequently: true });
  const otherLayerCanvas = document.createElement("canvas");
  const otherLayerCtx = otherLayerCanvas.getContext("2d", { willReadFrequently: true });
  // Dedicated race-free load buffers (Include always loads into loadInc, Exclude into loadExc!)
  const loadIncCanvas = document.createElement("canvas");
  const loadIncCtx = loadIncCanvas.getContext("2d", { willReadFrequently: true });
  const loadExcCanvas = document.createElement("canvas");
  const loadExcCtx = loadExcCanvas.getContext("2d", { willReadFrequently: true });
  // Cached pre-tinted GPU-ready overlay canvases (eliminates 8-16 MB/frame getImageData lag!)
  const activeTintCanvas = document.createElement("canvas");
  const activeTintCtx = activeTintCanvas.getContext("2d", { willReadFrequently: true });
  const otherTintCanvas = document.createElement("canvas");
  const otherTintCtx = otherTintCanvas.getContext("2d", { willReadFrequently: true });
  const polishTintCanvas = document.createElement("canvas");
  const polishTintCtx = polishTintCanvas.getContext("2d", { willReadFrequently: true });
  const samCandTintCanvas = document.createElement("canvas");
  const samCandTintCtx = samCandTintCanvas.getContext("2d", { willReadFrequently: true });
  const trackedCutoutCanvas = document.createElement("canvas");
  const trackedCutoutCtx = trackedCutoutCanvas.getContext("2d", { willReadFrequently: true });
  let activeTintBuf = null;
  let otherTintBuf = null;
  let activeTintKey = "";
  let activeTintDirty = true;
  let activeHasPx = false;
  let otherTintKey = "";
  let otherTintDirty = true;
  let otherHasPx = false;
  let polishTintKey = "";
  let polishTintDirty = true;
  let samCandTintDirty = true;
  let trackedCutoutDirty = true;
  let lastBadgeKey = "";
  let lastHudText = "";
  let rafId = 0;
  let scrubTimer = 0;

  // Full-res source frame pixel canvas + lazy CIELAB cache for LAB Wand / Smart Color Brush
  const srcCanvas = document.createElement("canvas");
  const srcCtx = srcCanvas.getContext("2d", { willReadFrequently: true });
  let cachedSrcRgba = null;
  let cachedLab = null;

  function scheduleRender() {
    if (rafId) return;
    rafId = requestAnimationFrame(() => {
      rafId = 0;
      renderViewport();
    });
  }

  function invalidateActiveTint(knownHasPx = null) {
    activeTintDirty = true;
    if (typeof knownHasPx === "boolean") activeHasPx = knownHasPx;
  }

  function invalidateOtherTint(knownHasPx = null) {
    otherTintDirty = true;
    if (typeof knownHasPx === "boolean") otherHasPx = knownHasPx;
  }

  function fillTintBuffer(md, out, rgb, alphaScale, mode) {
    const [cr, cg, cb] = rgb;
    let has = false;
    if (mode === "cutout") {
      for (let i = 0; i < md.length; i += 4) {
        const m = md[i];
        if (m > 0) has = true;
        out[i] = 8; out[i + 1] = 12; out[i + 2] = 14;
        out[i + 3] = Math.round(((255 - m) / 255.0) * 215);
      }
    } else if (mode === "binary") {
      const aOn = Math.round(alphaScale * 255);
      for (let i = 0; i < md.length; i += 4) {
        const on = md[i] > 127;
        if (md[i] > 0) has = true;
        out[i] = cr; out[i + 1] = cg; out[i + 2] = cb;
        out[i + 3] = on ? aOn : 0;
      }
    } else {
      for (let i = 0; i < md.length; i += 4) {
        const m = md[i];
        if (m > 0) has = true;
        out[i] = cr; out[i + 1] = cg; out[i + 2] = cb;
        out[i + 3] = Math.round(m * alphaScale);
      }
    }
    return has;
  }

  function currentActiveTintKey() {
    const rgb = activeLayer === "exclude" ? [248, 82, 92] : st.overlayColor;
    return `${activeLayer}|${st.viewMode}|${rgb[0]},${rgb[1]},${rgb[2]}|${st.maskOpacity.toFixed(2)}|${imgW}x${imgH}`;
  }

  function ensureActiveTint() {
    if (!imgW || !imgH || maskCanvas.width !== imgW || maskCanvas.height !== imgH) return;
    const key = currentActiveTintKey();
    if (!activeTintDirty && activeTintKey === key) return;
    if (activeTintCanvas.width !== imgW || activeTintCanvas.height !== imgH) {
      activeTintCanvas.width = imgW;
      activeTintCanvas.height = imgH;
      activeTintBuf = activeTintCtx.createImageData(imgW, imgH);
    } else if (!activeTintBuf) {
      activeTintBuf = activeTintCtx.createImageData(imgW, imgH);
    }
    const md = maskCtx.getImageData(0, 0, imgW, imgH).data;
    const rgb = activeLayer === "exclude" ? [248, 82, 92] : st.overlayColor;
    activeHasPx = fillTintBuffer(md, activeTintBuf.data, rgb, st.maskOpacity, st.viewMode);
    activeTintCtx.putImageData(activeTintBuf, 0, 0);
    activeTintKey = key;
    activeTintDirty = false;
  }

  // Ultra-fast partial dirty-rect tint update while brushing (<0.1ms instead of 45ms full-frame!)
  function updateActiveTintRect(rx, ry, rw, rh, isErase) {
    if (!imgW || !imgH || maskCanvas.width !== imgW || maskCanvas.height !== imgH) return;
    const key = currentActiveTintKey();
    if (activeTintDirty || activeTintKey !== key || activeTintCanvas.width !== imgW || activeTintCanvas.height !== imgH) {
      activeTintDirty = true;
      if (!isErase) activeHasPx = true;
      return;
    }
    const x0 = clamp(Math.floor(rx), 0, imgW - 1);
    const y0 = clamp(Math.floor(ry), 0, imgH - 1);
    const x1 = clamp(Math.ceil(rx + rw), 0, imgW);
    const y1 = clamp(Math.ceil(ry + rh), 0, imgH);
    const bw = x1 - x0;
    const bh = y1 - y0;
    if (bw <= 0 || bh <= 0) return;
    const md = maskCtx.getImageData(x0, y0, bw, bh).data;
    const td = activeTintCtx.createImageData(bw, bh);
    const rgb = activeLayer === "exclude" ? [248, 82, 92] : st.overlayColor;
    fillTintBuffer(md, td.data, rgb, st.maskOpacity, st.viewMode);
    activeTintCtx.putImageData(td, x0, y0);
    if (!isErase) activeHasPx = true;
  }

  function ensureOtherTint() {
    if (!imgW || !imgH || otherLayerCanvas.width !== imgW || otherLayerCanvas.height !== imgH) return;
    const key = `${activeLayer}|${imgW}x${imgH}`;
    if (!otherTintDirty && otherTintKey === key) return;
    if (otherTintCanvas.width !== imgW || otherTintCanvas.height !== imgH) {
      otherTintCanvas.width = imgW;
      otherTintCanvas.height = imgH;
      otherTintBuf = otherTintCtx.createImageData(imgW, imgH);
    } else if (!otherTintBuf) {
      otherTintBuf = otherTintCtx.createImageData(imgW, imgH);
    }
    const omd = otherLayerCtx.getImageData(0, 0, imgW, imgH).data;
    const oCol = activeLayer === "include" ? [251, 146, 60] : [45, 212, 191];
    otherHasPx = fillTintBuffer(omd, otherTintBuf.data, oCol, 0.30, "overlay");
    otherTintCtx.putImageData(otherTintBuf, 0, 0);
    otherTintKey = key;
    otherTintDirty = false;
  }

  function ensurePolishTint() {
    if (!polishHasResult || !imgW || !imgH || polishCanvas.width !== imgW || polishCanvas.height !== imgH) return;
    const key = `${st.viewMode}|${st.maskOpacity.toFixed(2)}|${imgW}x${imgH}`;
    if (!polishTintDirty && polishTintKey === key) return;
    if (polishTintCanvas.width !== imgW || polishTintCanvas.height !== imgH) {
      polishTintCanvas.width = imgW;
      polishTintCanvas.height = imgH;
    }
    const pmd = polishCtx.getImageData(0, 0, imgW, imgH).data;
    const td = polishTintCtx.createImageData(imgW, imgH);
    fillTintBuffer(pmd, td.data, [167, 139, 250], st.maskOpacity, st.viewMode);
    polishTintCtx.putImageData(td, 0, 0);
    polishTintKey = key;
    polishTintDirty = false;
  }

  function ensureSamCandTint() {
    if (!samCandHasMask || !imgW || !imgH || samCandCanvas.width !== imgW || samCandCanvas.height !== imgH) return;
    if (!samCandTintDirty && samCandTintCanvas.width === imgW && samCandTintCanvas.height === imgH) return;
    samCandTintCanvas.width = imgW;
    samCandTintCanvas.height = imgH;
    const cmd = samCandCtx.getImageData(0, 0, imgW, imgH).data;
    const td = samCandTintCtx.createImageData(imgW, imgH);
    fillTintBuffer(cmd, td.data, [56, 189, 248], 0.52, "binary");
    samCandTintCtx.putImageData(td, 0, 0);
    samCandTintDirty = false;
  }

  function ensureTrackedCutout() {
    if (!trackedGrayImg || !imgW || !imgH) return;
    if (!trackedCutoutDirty && trackedCutoutCanvas.width === imgW && trackedCutoutCanvas.height === imgH) return;
    trackedCutoutCanvas.width = imgW;
    trackedCutoutCanvas.height = imgH;
    trackedCutoutCtx.clearRect(0, 0, imgW, imgH);
    trackedCutoutCtx.drawImage(trackedGrayImg, 0, 0, imgW, imgH);
    const md = trackedCutoutCtx.getImageData(0, 0, imgW, imgH).data;
    const td = trackedCutoutCtx.createImageData(imgW, imgH);
    fillTintBuffer(md, td.data, st.overlayColor, st.maskOpacity, "cutout");
    trackedCutoutCtx.putImageData(td, 0, 0);
    trackedCutoutDirty = false;
  }

  function activeStore() {
    return activeLayer === "exclude"
      ? { saved: savedExcFiles, bufs: excBuffers, del: deletedExcs }
      : { saved: savedKfFiles, bufs: kfBuffers, del: deletedKfs };
  }

  function otherStore() {
    return activeLayer === "exclude"
      ? { saved: savedKfFiles, bufs: kfBuffers, del: deletedKfs }
      : { saved: savedExcFiles, bufs: excBuffers, del: deletedExcs };
  }

  function hasNonEmptyMask(imageData) {
    if (!imageData || !imageData.data) return false;
    const d = imageData.data;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i] > 0) return true;
    }
    return false;
  }

  function ensureLabCache() {
    if (cachedLab && cachedSrcRgba) return true;
    if (!imgObj || !imgW || !imgH) return false;
    srcCanvas.width = imgW;
    srcCanvas.height = imgH;
    srcCtx.drawImage(imgObj, 0, 0, imgW, imgH);
    cachedSrcRgba = srcCtx.getImageData(0, 0, imgW, imgH).data;
    cachedLab = buildLabCache(cachedSrcRgba, imgW, imgH);
    return true;
  }

  // Editor settings
  const st = {
    tool: "brush",          // brush | eraser | sampick | poly | lasso | bucket | wand | smartbrush | hand
    shape: "round",         // round | square
    opMode: "add",          // add | sub (for sampick, poly, lasso, bucket, wand, smartbrush)
    thickness: 36,
    hardness: 1.0,
    opacity: 1.0,
    stepPct: 5,
    maskOpacity: 0.58,
    overlayColor: [239, 68, 68], // Red default
    viewMode: "overlay",    // overlay | binary | bw | cutout
    // LAB Color Wand (W) & Smart Color Brush (C)
    labTol: 14,
    labLumaW: 0.35,
    labFalloff: 2,
    labContiguous: true,
    labAutoSample: true,
    labSwatches: [],        // [{ lab:[L,a,b], rgb:[r,g,b] }] up to 6 via Shift+Click
    // SAM 3 AI Assist settings
    aiSign: "add",          // add | sub for text find & BiRefNet Subject/BG
    aiThresh: 0.65,
    aiPickMode: "all",      // all | largest
    aiBusy: false,
    zoom: 1.0,
    panX: 0,
    panY: 0,
    spaceDown: false,
    altPeek: false,
    altHeld: false,
    cursorX: -1,
    cursorY: -1,
    hoverImgX: -1,
    hoverImgY: -1,
  };

  // Polygon, Lasso, SAM Stroke & Alt+RMB Brush Adjust state
  let polyPts = [];
  let lassoPts = [];
  let samStrokePts = [];
  let samStrokeSub = false;
  let isDrawing = false;
  let lastImgPt = null;
  let isPanning = false;
  let panStart = null;
  let isBrushAdjust = false;
  let brushAdjStart = null;

  // Per-frame Undo / Redo stack (ImageData snapshots, capped at 40)
  let undoStack = [];
  let redoStack = [];
  const MAX_UNDO = 40;

  function listIndicesFromStore(store) {
    const set = new Set();
    for (const k of Object.keys(store.saved)) {
      const fi = parseInt(k, 10);
      if (Number.isFinite(fi) && !store.del.has(fi)) set.add(fi);
    }
    for (const [fi, entry] of store.bufs.entries()) {
      if (entry && entry.imageData && hasNonEmptyMask(entry.imageData)) set.add(fi);
    }
    return Array.from(set).sort((a, b) => a - b);
  }

  function listActiveKeyframeIndices() {
    return listIndicesFromStore({ saved: savedKfFiles, bufs: kfBuffers, del: deletedKfs });
  }

  function listActiveExcludeIndices() {
    return listIndicesFromStore({ saved: savedExcFiles, bufs: excBuffers, del: deletedExcs });
  }

  function currentActiveCanvasHasPixels() {
    if (!maskCanvas.width || !maskCanvas.height) return false;
    if (!activeTintDirty) return activeHasPx;
    return hasNonEmptyMask(maskCtx.getImageData(0, 0, maskCanvas.width, maskCanvas.height));
  }

  // Scrub-to-Fix: when editing a blank tracked frame, copy the tracked mask into maskCanvas first!
  function promoteTrackedToKeyframe() {
    if (!frameReady || !trackedViewActive) return false;
    if (!trackedGrayImg && !trackedOverlayImg) return false;
    if (activeLayer !== "include") return false;
    if (emptyFramesSet.has(curFrame)) return false;
    if (currentActiveCanvasHasPixels()) return false;
    maskCtx.fillStyle = "#000000";
    maskCtx.fillRect(0, 0, imgW, imgH);
    if (trackedGrayImg) {
      maskCtx.drawImage(trackedGrayImg, 0, 0, imgW, imgH);
    } else if (trackedOverlayImg) {
      // Immediate fallback if user paints before deferred grayscale fetch settles
      const tmp = document.createElement("canvas");
      tmp.width = imgW; tmp.height = imgH;
      const tctx = tmp.getContext("2d", { willReadFrequently: true });
      tctx.drawImage(trackedOverlayImg, 0, 0, imgW, imgH);
      const ovd = tctx.getImageData(0, 0, imgW, imgH).data;
      const out = maskCtx.createImageData(imgW, imgH);
      const od = out.data;
      for (let i = 0; i < ovd.length; i += 4) {
        // Ignore crimson exclude tint (235,68,78 / 255,110,118) while keeping positive IDs
        const isExcTint = ovd[i] >= 225 && ovd[i + 1] <= 120 && ovd[i + 2] <= 125;
        const v = (ovd[i + 3] > 20 && !isExcTint) ? 255 : 0;
        od[i] = od[i + 1] = od[i + 2] = v;
        od[i + 3] = 255;
      }
      maskCtx.putImageData(out, 0, 0);
    }
    invalidateActiveTint(true);
    undoStack = [maskCtx.getImageData(0, 0, imgW, imgH)];
    redoStack = [];
    curFrameDirty = true;
    editedMasksSinceTrack = true;
    setAiStatus(`Promoted tracked F${curFrame} into corrective keyframe`, "ok");
    return true;
  }

  function stashCurrentFrame() {
    if (!frameReady || !imgObj || !maskCanvas.width || !maskCanvas.height) return;
    const store = activeStore();
    const snap = maskCtx.getImageData(0, 0, maskCanvas.width, maskCanvas.height);
    const hasPx = hasNonEmptyMask(snap);
    activeHasPx = hasPx;
    if (hasPx) {
      store.bufs.set(curFrame, {
        imageData: snap,
        undoStack: undoStack.slice(),
        redoStack: redoStack.slice(),
        dirty: curFrameDirty,
      });
      store.del.delete(curFrame);
      if (activeLayer === "include") emptyFramesSet.delete(curFrame);
    } else {
      store.bufs.delete(curFrame);
      if (curFrameDirty || store.saved[String(curFrame)]) {
        store.del.add(curFrame);
        delete store.saved[String(curFrame)];
      }
    }
    syncKfStrip();
  }

  function setActiveLayer(nextLayer) {
    if (nextLayer === activeLayer) return;
    if (frameReady && imgObj && maskCanvas.width && maskCanvas.height) {
      stashCurrentFrame();
      const prevSnap = maskCtx.getImageData(0, 0, maskCanvas.width, maskCanvas.height);
      const otherSnap = otherLayerCtx.getImageData(0, 0, otherLayerCanvas.width, otherLayerCanvas.height);
      activeLayer = nextLayer;
      maskCtx.putImageData(otherSnap, 0, 0);
      otherLayerCtx.putImageData(prevSnap, 0, 0);
      invalidateActiveTint();
      invalidateOtherTint();
      const store = activeStore();
      if (store.bufs.has(curFrame)) {
        const entry = store.bufs.get(curFrame);
        undoStack = entry.undoStack.length ? entry.undoStack.slice() : [maskCtx.getImageData(0, 0, imgW, imgH)];
        redoStack = entry.redoStack.slice();
        curFrameDirty = Boolean(entry.dirty);
      } else {
        undoStack = [maskCtx.getImageData(0, 0, imgW, imgH)];
        redoStack = [];
        curFrameDirty = false;
      }
    } else {
      // Frame still loading — loadEditorFrame loads Include/Exclude into dedicated race-free buffers
      // and assigns maskCanvas/otherLayerCanvas using activeLayer when tryFinish() runs!
      activeLayer = nextLayer;
    }
    syncKfStrip();
    scheduleRender();
  }

  function pushUndo(markDirty = true) {
    if (!maskCanvas.width || !maskCanvas.height) return;
    const snap = maskCtx.getImageData(0, 0, maskCanvas.width, maskCanvas.height);
    const hasPx = hasNonEmptyMask(snap);
    activeHasPx = hasPx;
    undoStack.push(snap);
    if (undoStack.length > MAX_UNDO) undoStack.shift();
    redoStack.length = 0;
    if (markDirty) {
      curFrameDirty = true;
      editedMasksSinceTrack = true;
      polishHasResult = false;
      if (frameReady) {
        const store = activeStore();
        if (hasPx) {
          store.bufs.set(curFrame, {
            imageData: snap,
            undoStack: undoStack.slice(),
            redoStack: redoStack.slice(),
            dirty: true,
          });
          store.del.delete(curFrame);
          if (activeLayer === "include") emptyFramesSet.delete(curFrame);
        } else {
          store.bufs.delete(curFrame);
          store.del.add(curFrame);
          delete store.saved[String(curFrame)];
        }
        syncKfStrip();
      }
    }
  }

  function doUndo() {
    if (undoStack.length <= 1) return;
    const cur = undoStack.pop();
    redoStack.push(cur);
    const snap = undoStack[undoStack.length - 1];
    maskCtx.putImageData(snap, 0, 0);
    invalidateActiveTint();
    curFrameDirty = true;
    editedMasksSinceTrack = true;
    polishHasResult = false;
    stashCurrentFrame();
    scheduleRender();
  }

  function doRedo() {
    if (!redoStack.length) return;
    const next = redoStack.pop();
    undoStack.push(next);
    maskCtx.putImageData(next, 0, 0);
    invalidateActiveTint();
    curFrameDirty = true;
    editedMasksSinceTrack = true;
    polishHasResult = false;
    stashCurrentFrame();
    scheduleRender();
  }

  // --- Top Bar ---
  const topBar = document.createElement("div");
  topBar.className = "fme-m-top";

  const topLeft = document.createElement("div");
  topLeft.className = "fme-m-group";

  // Clean Mode Switcher inside Modal Header: Single Frame (SeC / MatAnyone) vs SAM 3.1 Video Track
  const modalModeSeg = document.createElement("div");
  modalModeSeg.className = "fme-mode-seg";
  const btnModeSingle = document.createElement("button");
  btnModeSingle.type = "button";
  btnModeSingle.textContent = "🎯 Single Frame";
  btnModeSingle.title = "Single-frame annotation seed mode (SeC-4B / MatAnyone 2). Hides video-tracking controls while keeping Include (+) / Exclude (−) layers.";
  const btnModeTrack = document.createElement("button");
  btnModeTrack.type = "button";
  btnModeTrack.textContent = "🎬 Video Track";
  btnModeTrack.title = "Full-clip bidirectional SAM 3.1 video tracking mode (shows ▶ Track Clip, Empty Breaks, multi-keyframe timeline, and Object IDs).";
  btnModeSingle.onclick = () => { curVideoMode = "single_seed_frame"; syncModalMode(); scheduleRender(); };
  btnModeTrack.onclick = () => { curVideoMode = "sam3_track_video"; syncModalMode(); scheduleRender(); };
  modalModeSeg.append(btnModeSingle, btnModeTrack);

  const btnUndo = document.createElement("button");
  btnUndo.className = "fme-m-btn"; btnUndo.textContent = "↶"; btnUndo.title = "Undo (Ctrl+Z)";
  btnUndo.onclick = doUndo;

  const btnRedo = document.createElement("button");
  btnRedo.className = "fme-m-btn"; btnRedo.textContent = "↷"; btnRedo.title = "Redo (Ctrl+Y)";
  btnRedo.onclick = doRedo;

  const btnInv = document.createElement("button");
  btnInv.className = "fme-m-btn"; btnInv.textContent = "Invert"; btnInv.title = "Invert active layer mask (I)";
  btnInv.onclick = () => {
    promoteTrackedToKeyframe();
    const id = maskCtx.getImageData(0, 0, imgW, imgH);
    const d = id.data;
    for (let i = 0; i < d.length; i += 4) {
      const v = 255 - d[i];
      d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255;
    }
    maskCtx.putImageData(id, 0, 0);
    invalidateActiveTint();
    pushUndo();
    scheduleRender();
  };

  const btnClr = document.createElement("button");
  btnClr.className = "fme-m-btn"; btnClr.textContent = "Clear"; btnClr.title = "Clear active layer mask on current frame";
  btnClr.onclick = () => {
    maskCtx.fillStyle = "#000000";
    maskCtx.fillRect(0, 0, imgW, imgH);
    invalidateActiveTint(false);
    pushUndo();
    scheduleRender();
  };

  const hiddenImportPng = document.createElement("input");
  hiddenImportPng.type = "file";
  hiddenImportPng.accept = "image/png,image/*";
  hiddenImportPng.style.display = "none";
  hiddenImportPng.onchange = async () => {
    const f = hiddenImportPng.files?.[0];
    if (!f) return;
    try {
      await applyPngMaskBlob(f, st.opMode === "sub" ? "sub" : "add");
      setAiStatus(`Imported PNG (${st.opMode === "sub" ? "subtracted" : "added"}) onto F${curFrame}`, "ok");
    } catch (err) {
      setAiStatus(`Import failed: ${err.message}`, "err");
    }
    hiddenImportPng.value = "";
  };

  const btnImport = document.createElement("button");
  btnImport.className = "fme-m-btn";
  btnImport.textContent = "📂 Import";
  btnImport.title = "Import an external roto matte PNG onto this frame's active layer (uses + Add / − Subtract mode; Clear first to replace).";
  btnImport.onclick = () => hiddenImportPng.click();

  const btnExport = document.createElement("button");
  btnExport.className = "fme-m-btn";
  btnExport.textContent = "💾 Export";
  btnExport.title = "Download the current frame's active layer mask as a full-res PNG.";
  btnExport.onclick = () => {
    if (!maskCanvas.width || !maskCanvas.height) return;
    maskCanvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `fme_frame_${curFrame}_${activeLayer}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, "image/png");
  };

  const btnFit = document.createElement("button");
  btnFit.className = "fme-m-btn"; btnFit.textContent = "Fit"; btnFit.title = "Fit image to screen (0)";
  btnFit.onclick = fitToStage;

  const btn100 = document.createElement("button");
  btn100.className = "fme-m-btn"; btn100.textContent = "100%"; btn100.title = "1:1 pixel zoom (1)";
  btn100.onclick = () => { st.zoom = 1.0; centerImage(); renderViewport(); };

  const btnEye = document.createElement("button");
  btnEye.className = "fme-m-btn";
  btnEye.textContent = "👁 Overlay";
  btnEye.title = "Toggle Cutout inspection view (V). Shift+Click (or Shift+V) switches to raw B&W Alpha matte.";
  const syncEyeBtn = () => {
    const on = st.viewMode === "cutout" || st.viewMode === "bw";
    btnEye.classList.toggle("eye-on", on);
    btnEye.textContent = st.viewMode === "bw" ? "👁 B&W" : st.viewMode === "cutout" ? "👁 Cutout" : "👁 Overlay";
  };
  btnEye.onclick = (e) => {
    if (e.shiftKey) {
      st.viewMode = st.viewMode === "bw" ? "overlay" : "bw";
    } else {
      st.viewMode = st.viewMode === "overlay" || st.viewMode === "binary" ? "cutout" : "overlay";
    }
    syncEyeBtn();
    syncSideUI();
    renderViewport();
  };

  const btnPolish = document.createElement("button");
  btnPolish.className = "fme-m-btn";
  btnPolish.textContent = "✨ Polish";
  btnPolish.title = "Preview server-side Edge Polish (Smooth / Guided / Beads LAB / BiRefNet Fine) with a live Before/After split-wipe slider.";
  btnPolish.onclick = () => {
    polishActive = !polishActive;
    btnPolish.classList.toggle("active", polishActive);
    polishBar.classList.toggle("hidden", !polishActive);
    if (polishActive) {
      runPolishPreview();
    } else {
      renderViewport();
    }
  };

  let aiBarOpen = true;
  const btnToggleAiBar = document.createElement("button");
  btnToggleAiBar.className = "fme-m-btn active";
  btnToggleAiBar.textContent = "🤖 AI";
  btnToggleAiBar.title = "Show or hide the SAM 3 Text Find & BiRefNet AI Assist bar for extra vertical canvas space.";
  btnToggleAiBar.onclick = () => {
    aiBarOpen = !aiBarOpen;
    btnToggleAiBar.classList.toggle("active", aiBarOpen);
    aiBar.classList.toggle("hidden", !aiBarOpen);
    setTimeout(() => { resizeViewCanvas(); scheduleRender(); }, 0);
  };

  topLeft.append(
    modalModeSeg,
    Object.assign(document.createElement("div"), { className: "fme-m-sep" }),
    btnUndo,
    btnRedo,
    Object.assign(document.createElement("div"), { className: "fme-m-sep" }),
    btnInv,
    btnClr,
    Object.assign(document.createElement("div"), { className: "fme-m-sep" }),
    btnFit,
    btn100,
    btnEye,
    btnPolish,
    btnToggleAiBar
  );

  // Center: Live Frame Scrubber + Best Frame Scanner inside Modal
  const topMid = document.createElement("div");
  topMid.className = "fme-m-group";
  const btnPrevF = document.createElement("button");
  btnPrevF.className = "fme-m-btn"; btnPrevF.textContent = "◀"; btnPrevF.title = "Previous frame";
  const frameSlider = document.createElement("input");
  frameSlider.type = "range"; frameSlider.className = "fme-frame-slider-top";
  frameSlider.min = "0"; frameSlider.max = String(Math.max(0, totalFrames - 1));
  frameSlider.value = String(curFrame);
  const btnNextF = document.createElement("button");
  btnNextF.className = "fme-m-btn"; btnNextF.textContent = "▶"; btnNextF.title = "Next frame";
  const frameLbl = document.createElement("span");
  frameLbl.style.cssText = "font-size:11px;font-weight:700;color:#5eead4;font-variant-numeric:tabular-nums;min-width:82px;text-align:center;";
  const updateFrameLabel = () => { frameLbl.textContent = `F ${curFrame} / ${totalFrames - 1}`; };
  updateFrameLabel();

  const btnBestF = document.createElement("button");
  btnBestF.className = "fme-m-btn";
  btnBestF.textContent = "⚡ Best";
  btnBestF.title = "Auto-scan the clip for the sharpest, least motion-blurred anchor frame and jump straight to it.";
  btnBestF.onclick = async () => {
    if (st.aiBusy) return;
    setAiStatus("Scanning clip for sharpest anchor frame...", "busy");
    try {
      const q = new URLSearchParams({
        node_id: String(nodeId),
        wired: wired ? "1" : "0",
        source_mode: sourceMode || "input folder",
        media_file: mediaFile || "",
      });
      const resp = await api.fetchApi(`/frame_mask_editor/best_frame?${q.toString()}`);
      const d = await resp.json();
      if (!d.ok) {
        setAiStatus(d.error || "Best Frame scan failed", "err");
        return;
      }
      jumpFrame(d.best_frame);
      const topTxt = Array.isArray(d.top_frames) ? d.top_frames.map((f) => `F${f}`).join(", ") : `F${d.best_frame}`;
      setAiStatus(`⚡ Best Frame F${d.best_frame} (top: ${topTxt} · ${d.ms || 0}ms)`, "ok");
    } catch (err) {
      setAiStatus(`Best Frame error: ${err.message}`, "err");
    }
  };

  const jumpFrame = (nextIdx, deferLoad = false) => {
    const target = clamp(Math.round(nextIdx), 0, totalFrames - 1);
    if (target === curFrame && frameReady && !scrubTimer) return;
    if (frameReady) {
      stashCurrentFrame();
      frameReady = false;
    }
    polyPts = [];
    lassoPts = [];
    samStrokePts = [];
    clearSamMultiPins(false);
    clearSceneDetections(false);
    nameClickMode = false;
    btnNameClick.classList.remove("active");
    polishHasResult = false;
    polyBar.classList.add("hidden");
    curFrame = target;
    curFrameDirty = false;
    frameSlider.value = String(curFrame);
    updateFrameLabel();
    syncKfStrip();
    if (scrubTimer) { clearTimeout(scrubTimer); scrubTimer = 0; }
    if (deferLoad) {
      scrubTimer = setTimeout(() => {
        scrubTimer = 0;
        loadEditorFrame(curFrame, false);
      }, 28);
    } else {
      loadEditorFrame(curFrame, false);
    }
  };
  btnPrevF.onclick = () => jumpFrame(curFrame - 1, false);
  btnNextF.onclick = () => jumpFrame(curFrame + 1, false);
  frameSlider.oninput = () => jumpFrame(parseInt(frameSlider.value, 10), true);
  frameSlider.onchange = () => {
    if (scrubTimer) {
      clearTimeout(scrubTimer);
      scrubTimer = 0;
      loadEditorFrame(curFrame, false);
    }
  };
  const btnRefreshVid = document.createElement("button");
  btnRefreshVid.className = "fme-m-btn";
  btnRefreshVid.textContent = "↻ Video";
  btnRefreshVid.title = "Queue ONLY the upstream input video into this node (without running downstream render) and reload the live frames here.";
  btnRefreshVid.onclick = async () => {
    if (st.aiBusy || typeof onRefreshVideo !== "function") return;
    btnRefreshVid.disabled = true;
    btnRefreshVid.textContent = "⏳ Video…";
    setAiStatus("Queuing upstream input video…", "busy");
    try {
      const res = await onRefreshVideo();
      if (!res?.ok) {
        setAiStatus(res?.error || "Video refresh failed", "err");
        return;
      }
      const nextTotal = Math.max(1, Number(res.frameCount || 1));
      totalFrames = nextTotal;
      frameSlider.max = String(Math.max(0, totalFrames - 1));
      curFrame = clamp(curFrame, 0, totalFrames - 1);
      frameSlider.value = String(curFrame);
      updateFrameLabel();
      const showScrub = totalFrames > 1;
      [btnPrevF, frameSlider, btnNextF, frameLbl, btnBestF].forEach((el) => {
        el.style.display = showScrub ? "" : "none";
      });
      trackedViewActive = false;
      trackedOverlayImg = null;
      trackedGrayImg = null;
      polishHasResult = false;
      loadEditorFrame(curFrame, true);
      setAiStatus(`✓ Input video refreshed (${totalFrames}f · ${res.width || 0}×${res.height || 0})`, "ok");
    } catch (err) {
      setAiStatus(`Refresh error: ${err?.message || err}`, "err");
    } finally {
      btnRefreshVid.disabled = false;
      btnRefreshVid.textContent = "↻ Video";
    }
  };

  topMid.append(btnPrevF, frameSlider, btnNextF, frameLbl, btnBestF);
  if (totalFrames <= 1) {
    [btnPrevF, frameSlider, btnNextF, frameLbl, btnBestF].forEach((el) => {
      el.style.display = "none";
    });
  }
  if (wired && typeof onRefreshVideo === "function") {
    topMid.appendChild(btnRefreshVid);
  }

  // Right: Track Clip + Save / Cancel
  const topRight = document.createElement("div");
  topRight.className = "fme-m-group";
  const btnTrackClip = document.createElement("button");
  btnTrackClip.className = "fme-m-btn track";
  btnTrackClip.textContent = "▶ Track Clip";
  btnTrackClip.title = "Run SAM 3.1 bidirectional multi-keyframe tracking right now so you can scrub tracked frames live, toggle object IDs, and paint fixes directly onto any frame!";
  btnTrackClip.onclick = () => runLiveTrackClip();
  if (totalFrames > 1) {
    topRight.appendChild(btnTrackClip);
  }
  const btnSave = document.createElement("button");
  btnSave.className = "fme-m-btn save"; btnSave.textContent = "✓ Save Mask";
  const btnCancel = document.createElement("button");
  btnCancel.className = "fme-m-btn"; btnCancel.textContent = "✕ Cancel";
  topRight.append(btnSave, btnCancel);
  topBar.append(topLeft, topMid, topRight);

  // --- Body: Left Tool Palette + Center Stage + Right Sidebar ---
  const body = document.createElement("div");
  body.className = "fme-m-body";

  const toolBar = document.createElement("div");
  toolBar.className = "fme-m-tools";
  const TOOLS = [
    { id: "brush", icon: "🖌", key: "B", tip: "Precision Brush (B) — paint mask foreground. [ / ] resizes, Alt+Right-drag adjusts size & softness." },
    { id: "eraser", icon: "⌫", key: "E", tip: "Precision Eraser (E) — erase mask cleanly. Right-click drag also erases." },
    { id: "sampick", icon: "🎯", key: "S", tip: "SAM 3 AI Pick (S) — click or drag a stroke over any object to segment it instantly with SAM 3 (per-frame cached). Ctrl+Click or Right-Click subtracts the clicked object." },
    { id: "poly", icon: "⬠", key: "P", tip: "Polygon Roto Pen (P) — click sharp vertices along collars, beads, garments, or jawlines. Enter fills, Shift+Enter subtracts, Backspace undoes vertex." },
    { id: "lasso", icon: "◌", key: "L", tip: "Freehand Lasso (L) — draw a closed freehand loop to fill or subtract cleanly." },
    { id: "bucket", icon: "🪣", key: "G", tip: "Flood Fill Bucket (G) — click inside an enclosed outline or gap to fill or erase." },
    { id: "wand", icon: "✨", key: "W", tip: "LAB Color Wand (W) — click any bead, thread, or garment pixel to select matching CIELAB color across lighting/shadows. Shift+Click adds multi-swatches (up to 6)." },
    { id: "smartbrush", icon: "🪄", key: "C", tip: "Smart Color Brush (C) — sweep wide over beads/threads; only pixels matching sampled CIELAB color get painted (skin skipped). Shift+Click locks swatch, Alt+drag or Right-drag = Smart Color Eraser." },
    { id: "hand", icon: "✋", key: "H", tip: "Pan / Hand (H) — drag canvas (or hold Space with any tool). Scroll wheel zooms up to 1600%." },
  ];
  const toolBtns = {};
  TOOLS.forEach((t) => {
    const b = document.createElement("button");
    b.className = "fme-tool-btn";
    b.title = t.tip;
    b.innerHTML = `<span>${t.icon}</span><span class="k">${t.key}</span>`;
    b.onclick = () => selectTool(t.id);
    toolBar.appendChild(b);
    toolBtns[t.id] = b;
  });

  const stage = document.createElement("div");
  stage.className = "fme-m-stage";
  const viewCanvas = document.createElement("canvas");
  const viewCtx = viewCanvas.getContext("2d");
  const hud = document.createElement("div");
  hud.className = "fme-m-hud";
  const polyBar = document.createElement("div");
  polyBar.className = "fme-m-poly-bar hidden";
  polyBar.innerHTML = `<span>Polygon Roto: click points</span>`;
  const btnPolyAdd = document.createElement("button");
  btnPolyAdd.className = "fme-m-btn save"; btnPolyAdd.textContent = "Fill (Enter)";
  btnPolyAdd.onclick = () => commitPolygon("add");
  const btnPolySub = document.createElement("button");
  btnPolySub.className = "fme-m-btn"; btnPolySub.textContent = "Subtract (Shift+Enter)";
  btnPolySub.onclick = () => commitPolygon("sub");
  const btnPolyCancel = document.createElement("button");
  btnPolyCancel.className = "fme-m-btn"; btnPolyCancel.textContent = "Cancel";
  btnPolyCancel.onclick = () => { polyPts = []; polyBar.classList.add("hidden"); renderViewport(); };
  polyBar.append(btnPolyAdd, btnPolySub, btnPolyCancel);

  const stageBadge = document.createElement("div");
  stageBadge.className = "fme-stage-badge";
  stage.append(viewCanvas, stageBadge, hud, polyBar);

  // --- Right Inspector Sidebar ---
  const side = document.createElement("div");
  side.className = "fme-m-side";

  const secBrush = document.createElement("div");
  secBrush.className = "fme-m-sec";
  secBrush.innerHTML = `<span class="fme-label">Brush & Tool Settings</span>`;

  const btnResetBrush = document.createElement("button");
  btnResetBrush.className = "fme-m-btn";
  btnResetBrush.style.width = "100%";
  btnResetBrush.style.justifyContent = "center";
  btnResetBrush.textContent = "Reset to SeC-4B Defaults";
  btnResetBrush.onclick = () => {
    st.shape = "round"; st.opMode = "add"; st.thickness = 36; st.hardness = 1.0; st.opacity = 1.0; st.stepPct = 5;
    st.labTol = 14; st.labLumaW = 0.35; st.labFalloff = 2; st.labContiguous = true; st.labAutoSample = true; st.labSwatches = [];
    syncSideUI();
    syncLabBar();
  };

  // Shape pills
  const shapeRow = document.createElement("div");
  shapeRow.className = "fme-pills";
  const bRound = document.createElement("button"); bRound.className = "fme-pill"; bRound.textContent = "○ Round";
  const bSquare = document.createElement("button"); bSquare.className = "fme-pill"; bSquare.textContent = "□ Square";
  bRound.onclick = () => { st.shape = "round"; syncSideUI(); };
  bSquare.onclick = () => { st.shape = "square"; syncSideUI(); };
  shapeRow.append(bRound, bSquare);

  // Add / Subtract mode pills (for Poly, Lasso, Bucket)
  const opRow = document.createElement("div");
  opRow.className = "fme-pills";
  const bAdd = document.createElement("button"); bAdd.className = "fme-pill"; bAdd.textContent = "+ Add";
  const bSub = document.createElement("button"); bSub.className = "fme-pill"; bSub.textContent = "− Subtract";
  bAdd.onclick = () => { st.opMode = "add"; syncSideUI(); };
  bSub.onclick = () => { st.opMode = "sub"; syncSideUI(); };
  opRow.append(bAdd, bSub);

  function makeSideRange(label, min, max, step, get, set, fmt) {
    const r = document.createElement("div"); r.className = "fme-m-range-row";
    const h = document.createElement("div"); h.className = "fme-m-range-head";
    const s1 = document.createElement("span"); s1.textContent = label;
    const s2 = document.createElement("b");
    h.append(s1, s2);
    const inp = document.createElement("input");
    inp.type = "range"; inp.min = String(min); inp.max = String(max); inp.step = String(step);
    inp.oninput = () => { set(parseFloat(inp.value)); s2.textContent = fmt(get()); renderViewport(); };
    r.append(h, inp);
    return {
      el: r,
      sync: () => { inp.value = String(get()); s2.textContent = fmt(get()); },
    };
  }

  const rThick = makeSideRange("Thickness", 1, 300, 1, () => st.thickness, (v) => { st.thickness = v; }, (v) => `${Math.round(v)} px`);
  const rHard = makeSideRange("Hardness (1 = SeC Crisp)", 0.05, 1.0, 0.05, () => st.hardness, (v) => { st.hardness = v; }, (v) => v.toFixed(2));
  const rOpac = makeSideRange("Stroke Opacity", 0.1, 1.0, 0.05, () => st.opacity, (v) => { st.opacity = v; }, (v) => v.toFixed(2));
  const rStep = makeSideRange("Step Size", 1, 40, 1, () => st.stepPct, (v) => { st.stepPct = v; }, (v) => `${Math.round(v)}%`);
  secBrush.append(btnResetBrush, shapeRow, opRow, rThick.el, rHard.el, rOpac.el, rStep.el);

  // Display & SeC View section
  const secDisp = document.createElement("div");
  secDisp.className = "fme-m-sec";
  secDisp.innerHTML = `<span class="fme-label">Overlay & SeC-4B Preview</span>`;

  const swatchRow = document.createElement("div");
  swatchRow.className = "fme-swatches";
  const SWATCHES = [
    { rgb: [239, 68, 68], hex: "#ef4444", name: "Red" },
    { rgb: [45, 212, 191], hex: "#2dd4bf", name: "Teal" },
    { rgb: [74, 222, 128], hex: "#4ade80", name: "Green" },
    { rgb: [232, 121, 249], hex: "#e879f9", name: "Magenta" },
  ];
  const swBtns = SWATCHES.map((sw) => {
    const b = document.createElement("button");
    b.className = "fme-swatch"; b.style.background = sw.hex; b.title = `${sw.name} mask tint`;
    b.onclick = () => { st.overlayColor = sw.rgb; syncSideUI(); renderViewport(); };
    swatchRow.appendChild(b);
    return { ...sw, b };
  });

  const rMaskOp = makeSideRange("Mask Opacity", 0.1, 1.0, 0.05, () => st.maskOpacity, (v) => { st.maskOpacity = v; }, (v) => `${Math.round(v * 100)}%`);

  const viewRow = document.createElement("div");
  viewRow.className = "fme-grid2";
  const VIEWS = [
    { id: "overlay", label: "Color Overlay", tip: "Show painted mask tinted over the frame." },
    { id: "binary", label: "SeC >0.5 View", tip: "Shows the exact hard binary >0.5 pixels SeCVideoSegmentation will receive." },
    { id: "bw", label: "B&W Alpha", tip: "Pure black & white alpha matte check." },
    { id: "cutout", label: "Cutout Check", tip: "Dims unmasked background to verify edge cleanliness." },
  ];
  const viewBtns = VIEWS.map((vw) => {
    const b = document.createElement("button");
    b.className = "fme-pill"; b.textContent = vw.label; b.title = vw.tip;
    b.onclick = () => { st.viewMode = vw.id; syncSideUI(); renderViewport(); };
    viewRow.appendChild(b);
    return { ...vw, b };
  });

  const tipBox = document.createElement("div");
  tipBox.style.cssText = "font-size:10.5px;line-height:1.45;color:#7ea0aa;";
  tipBox.innerHTML = `<b>Shortcuts:</b><br>• <b>S</b>: SAM 3 AI Pick (click/stroke, Ctrl/RMB=sub)<br>• <b>Alt + RMB Drag</b>: Brush size &amp; softness<br>• <b>V / Shift+V</b>: Eye Cutout / B&amp;W matte<br>• <b>[ / ]</b> (<b>Shift</b>): Size / Hardness<br>• <b>Scroll / Space</b>: Zoom (1600%) / Pan<br>• <b>W / C / P</b>: LAB Wand / Smart Brush / Poly`;

  const secFile = document.createElement("div");
  secFile.className = "fme-m-sec";
  secFile.innerHTML = `<span class="fme-label">External Roto Matte (PNG)</span>`;
  const fileBtnRow = document.createElement("div");
  fileBtnRow.className = "fme-grid2";
  btnImport.style.justifyContent = "center";
  btnExport.style.justifyContent = "center";
  fileBtnRow.append(btnImport, btnExport, hiddenImportPng);
  secFile.append(fileBtnRow);

  secDisp.append(swatchRow, rMaskOp.el, viewRow, tipBox);
  side.append(secBrush, secDisp, secFile);

  // --- Live SAM 3 Text Find & BiRefNet AI Assist Bar ---
  const aiBar = document.createElement("div");
  aiBar.className = "fme-ai-bar";

  const btnAiSign = document.createElement("button");
  btnAiSign.type = "button";
  btnAiSign.className = "fme-ai-sign";
  btnAiSign.textContent = "+";
  btnAiSign.title = "Toggle AI mode: + adds matches to mask, − subtracts matches from mask (typing '-face' also subtracts automatically).";
  const syncAiSign = () => {
    const isSub = st.aiSign === "sub";
    btnAiSign.textContent = isSub ? "−" : "+";
    btnAiSign.classList.toggle("sub", isSub);
  };
  btnAiSign.onclick = () => {
    st.aiSign = st.aiSign === "add" ? "sub" : "add";
    syncAiSign();
  };

  const inpFind = document.createElement("input");
  inpFind.type = "text";
  inpFind.className = "fme-ai-input";
  inpFind.placeholder = 'SAM 3 Find: "necklace, beads" or "-face"';
  inpFind.title = "Comma-separated SAM 3 text search on the current frame. Prefix with '-' (e.g. '-face, -hand') to subtract directly.";
  inpFind.addEventListener("pointerdown", (e) => e.stopPropagation());
  inpFind.addEventListener("keydown", (e) => {
    e.stopPropagation();
    if (e.key === "Enter") {
      e.preventDefault();
      runSam3TextFind();
    }
  });

  const btnFind = document.createElement("button");
  btnFind.type = "button";
  btnFind.className = "fme-m-btn save";
  btnFind.textContent = "Find";
  btnFind.title = "Run SAM 3 text segmentation on this frame and apply (+ add or − subtract) onto the mask.";
  btnFind.onclick = () => runSam3TextFind();

  const lAiThr = makeLabRange(
    "Sure", 0.30, 0.90, 0.05, () => st.aiThresh, (v) => { st.aiThresh = v; }, (v) => v.toFixed(2),
    "SAM 3 confidence threshold (0.65 default; lower to 0.45-0.55 for tiny beads/straps)."
  );
  lAiThr.sync();

  const btnAiPickMode = document.createElement("button");
  btnAiPickMode.type = "button";
  btnAiPickMode.className = "fme-m-btn";
  btnAiPickMode.textContent = "All";
  btnAiPickMode.title = "Toggle between matching ALL objects of the prompt or only the BIGGEST match.";
  btnAiPickMode.onclick = () => {
    st.aiPickMode = st.aiPickMode === "all" ? "largest" : "all";
    btnAiPickMode.textContent = st.aiPickMode === "all" ? "All" : "Biggest";
    btnAiPickMode.classList.toggle("active", st.aiPickMode === "largest");
  };

  const aiSep1 = Object.assign(document.createElement("div"), { className: "fme-m-sep" });

  // --- SAM-Verified Scene Detect & Click-to-Name Reverse-Labeling Controls ---
  const selDetectBackend = document.createElement("select");
  selDetectBackend.className = "fme-detect-sel";
  selDetectBackend.title = "Vision backend for discovering scene object labels before SAM 3 live verification.";
  [
    { val: "florence2", label: "⚡ Fast (F2)" },
    { val: "qwenvl", label: "🧠 Smart (Qwen)" },
  ].forEach((o) => {
    const opt = document.createElement("option");
    opt.value = o.val;
    opt.textContent = o.label;
    selDetectBackend.appendChild(opt);
  });
  selDetectBackend.value = detectBackend;
  selDetectBackend.addEventListener("pointerdown", (e) => e.stopPropagation());
  selDetectBackend.onchange = () => {
    detectBackend = selDetectBackend.value;
  };

  const btnDetectScene = document.createElement("button");
  btnDetectScene.type = "button";
  btnDetectScene.className = "fme-m-btn detect";
  btnDetectScene.textContent = "🔍 Detect";
  btnDetectScene.title = "Detect all objects on this frame with Florence-2 / Qwen3-VL and live-verify every label against SAM 3 so floating labels show the exact names SAM 3 recognizes.";
  btnDetectScene.onclick = () => runSceneDetect();

  const btnNameClick = document.createElement("button");
  btnNameClick.type = "button";
  btnNameClick.className = "fme-m-btn";
  btnNameClick.textContent = "🏷 Name";
  btnNameClick.title = "Click-to-Name reverse lookup: click any specific prop, bead, or fabric patch to discover the exact text prompt SAM 3 scores highest on it.";
  btnNameClick.onclick = () => {
    if (st.aiBusy) return;
    nameClickMode = !nameClickMode;
    btnNameClick.classList.toggle("active", nameClickMode);
    stage.style.cursor = nameClickMode ? "help" : (st.tool === "hand" ? "grab" : "crosshair");
    if (nameClickMode) {
      setAiStatus("🏷 Click any object/detail on the frame to find its exact SAM 3 name (Esc to cancel)", "ok");
    }
    scheduleRender();
  };

  const aiSepDetect = Object.assign(document.createElement("div"), { className: "fme-m-sep" });

  const btnSubj = document.createElement("button");
  btnSubj.type = "button";
  btnSubj.className = "fme-m-btn";
  btnSubj.textContent = "Subject";
  btnSubj.title = "1-click BiRefNet main-subject matte on this frame (uses + / − toggle on the left).";
  btnSubj.onclick = () => runBirefnetPick("subject");

  const btnBg = document.createElement("button");
  btnBg.type = "button";
  btnBg.className = "fme-m-btn";
  btnBg.textContent = "BG";
  btnBg.title = "1-click BiRefNet background matte on this frame (uses + / − toggle on the left).";
  btnBg.onclick = () => runBirefnetPick("background");

  const btnFreeVram = document.createElement("button");
  btnFreeVram.type = "button";
  btnFreeVram.className = "fme-m-btn";
  btnFreeVram.textContent = "🧹 VRAM";
  btnFreeVram.title = "Unload ONLY SAM 3 (+ CLIP) and BiRefNet from VRAM right now.";
  btnFreeVram.onclick = async () => {
    setAiStatus("Freeing VRAM...", "busy");
    try {
      const resp = await api.fetchApi("/frame_mask_editor/free_vram", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ node_id: nodeId }),
      });
      const data = await resp.json();
      const cnt = Array.isArray(data.freed) ? data.freed.length : 0;
      setAiStatus(cnt ? `Freed ${cnt} model(s)` : "VRAM already clear", "ok");
    } catch (err) {
      setAiStatus(`Free VRAM error: ${err.message}`, "err");
    }
  };

  const aiStatusEl = document.createElement("span");
  aiStatusEl.className = "fme-ai-status";
  aiStatusEl.textContent = "Checking AI...";

  function setAiStatus(text, kind = "") {
    aiStatusEl.textContent = text;
    aiStatusEl.className = "fme-ai-status" + (kind ? ` ${kind}` : "");
  }

  function setAiBusy(busy) {
    st.aiBusy = busy;
    btnFind.disabled = busy;
    btnDetectScene.disabled = busy;
    btnNameClick.disabled = busy;
    btnSubj.disabled = busy;
    btnBg.disabled = busy;
    btnTrackClip.disabled = busy;
    btnBestF.disabled = busy;
  }

  function appendCommaTerm(existing, term) {
    const clean = String(term || "").trim();
    if (!clean) return String(existing || "").trim();
    const parts = String(existing || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (!parts.some((p) => p.toLowerCase() === clean.toLowerCase())) {
      parts.push(clean);
    }
    return parts.join(", ");
  }

  function clearSceneDetections(shouldRender = true) {
    detectScanId = "";
    detectItems = [];
    detectIsClickLookup = false;
    detectHoverId = -1;
    detectSelectedId = -1;
    detectPillHitRects = [];
    syncDetectBar();
    if (shouldRender) scheduleRender();
  }

  async function applyDetectedItemMask(item, modeOverride = null) {
    if (!item || !detectScanId || st.aiBusy) return;
    const op = modeOverride || st.aiSign;
    detectSelectedId = Number(item.id);
    inpFind.value = item.label;
    syncDetectBar();
    setAiBusy(true);
    setAiStatus(`Applying SAM mask "${item.label}"...`, "busy");
    try {
      const q = new URLSearchParams({
        scan_id: String(detectScanId),
        item_id: String(item.id),
      });
      const resp = await api.fetchApi(`/frame_mask_editor/detect_mask?${q.toString()}`);
      if (!resp.ok) {
        const msg = await resp.text().catch(() => resp.statusText);
        setAiStatus(msg || "Detection mask expired — click Detect again", "err");
        return;
      }
      const blob = await resp.blob();
      await applyPngMaskBlob(blob, op);
      const act = op === "sub" ? "Subtracted" : "Added";
      const aliasTxt = Array.isArray(item.aliases) && item.aliases.length
        ? ` · also: ${item.aliases.slice(0, 2).map((a) => `${a.label} ${Math.round(a.score * 100)}%`).join(", ")}`
        : "";
      setAiStatus(`${act} "${item.label}" (${Math.round((item.score || 0) * 100)}%${item.count > 1 ? ` · ${item.count}×` : ""})${aliasTxt}`, "ok");
    } catch (err) {
      setAiStatus(`Mask apply error: ${err.message}`, "err");
    } finally {
      setAiBusy(false);
    }
  }

  async function runSceneDetect() {
    if (st.aiBusy || !frameReady) return;
    nameClickMode = false;
    btnNameClick.classList.remove("active");
    stage.style.cursor = st.tool === "hand" ? "grab" : "crosshair";
    const bkLabel = detectBackend === "qwenvl" ? "Qwen3-VL + SAM 3" : "Florence-2 + SAM 3";
    setAiBusy(true);
    btnDetectScene.textContent = "⏳ Scanning...";
    setAiStatus(`Scanning F${curFrame} with ${bkLabel} (SAM-verifying labels)...`, "busy");
    try {
      const resp = await api.fetchApi("/frame_mask_editor/detect_scene", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          node_id: nodeId,
          wired,
          media_file: mediaFile || "",
          source_mode: sourceMode || "input folder",
          frame_index: curFrame,
          backend: detectBackend,
          threshold: Math.max(0.35, Number((st.aiThresh - 0.15).toFixed(2))),
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        setAiStatus(data.error || "Scene detect failed", "err");
        return;
      }
      detectScanId = String(data.scan_id || "");
      detectItems = Array.isArray(data.items) ? data.items : [];
      detectIsClickLookup = false;
      detectShowOverlay = true;
      detectHoverId = -1;
      detectSelectedId = detectItems.length ? Number(detectItems[0].id) : -1;
      syncDetectBar();
      scheduleRender();
      const sec = ((data.ms || 0) / 1000).toFixed(1);
      if (!detectItems.length) {
        setAiStatus(`0 SAM-verified objects (tested ${data.candidates_tested || 0} in ${sec}s) — lower Sure or try Smart (Qwen)`, "err");
      } else {
        const bTag = data.backend === "qwenvl" ? "Qwen3-VL" : "Florence-2";
        setAiStatus(`✓ ${detectItems.length} SAM-verified labels via ${bTag} (${sec}s) — click any label to mask or copy`, "ok");
      }
    } catch (err) {
      setAiStatus(`Detect error: ${err.message}`, "err");
    } finally {
      btnDetectScene.textContent = "🔍 Detect";
      setAiBusy(false);
    }
  }

  async function runNameClickAt(ix, iy) {
    if (st.aiBusy || !frameReady) return;
    nameClickMode = false;
    btnNameClick.classList.remove("active");
    stage.style.cursor = st.tool === "hand" ? "grab" : "crosshair";
    const bkLabel = detectBackend === "qwenvl" ? "Qwen3-VL" : "Florence-2";
    setAiBusy(true);
    btnNameClick.textContent = "⏳ Naming...";
    setAiStatus(`Reverse-naming clicked object with ${bkLabel} + SAM 3...`, "busy");
    try {
      const resp = await api.fetchApi("/frame_mask_editor/name_click", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          node_id: nodeId,
          wired,
          media_file: mediaFile || "",
          source_mode: sourceMode || "input folder",
          frame_index: curFrame,
          x: ix,
          y: iy,
          backend: detectBackend,
          threshold: Math.max(0.30, Number((st.aiThresh - 0.20).toFixed(2))),
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        setAiStatus(data.error || "Name Click failed", "err");
        return;
      }
      detectScanId = String(data.scan_id || "");
      detectItems = Array.isArray(data.items) ? data.items : [];
      detectIsClickLookup = true;
      detectShowOverlay = true;
      detectHoverId = -1;
      detectSelectedId = detectItems.length ? Number(detectItems[0].id) : -1;
      if (detectItems.length) {
        inpFind.value = detectItems[0].label;
      }
      syncDetectBar();
      scheduleRender();
      const sec = ((data.ms || 0) / 1000).toFixed(1);
      if (!detectItems.length) {
        setAiStatus(`No matching SAM text name found (${sec}s) — try Smart (Qwen) or lower Sure`, "err");
      } else {
        const best = detectItems[0];
        const top3 = detectItems.slice(0, 3).map((it) => `"${it.label}" ${Math.round(it.score * 100)}%`).join(" · ");
        setAiStatus(`🏷 Best SAM match: ${top3} (${sec}s) — click pill to mask or +Track`, "ok");
      }
    } catch (err) {
      setAiStatus(`Name Click error: ${err.message}`, "err");
    } finally {
      btnNameClick.textContent = "🏷 Name";
      setAiBusy(false);
    }
  }

  async function applyPngMaskBlob(blob, mode) {
    promoteTrackedToKeyframe();
    const url = URL.createObjectURL(blob);
    try {
      const im = await new Promise((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = reject;
        el.src = url;
      });
      const tmp = document.createElement("canvas");
      tmp.width = imgW;
      tmp.height = imgH;
      const tctx = tmp.getContext("2d", { willReadFrequently: true });
      tctx.drawImage(im, 0, 0, imgW, imgH);
      const src = tctx.getImageData(0, 0, imgW, imgH).data;
      const dstImg = maskCtx.getImageData(0, 0, imgW, imgH);
      const dst = dstImg.data;
      const isSub = mode === "sub";
      let changed = 0;
      for (let i = 0; i < dst.length; i += 4) {
        const s = src[i];
        if (s === 0) continue;
        const cur = dst[i];
        const next = isSub ? Math.max(0, cur - s) : Math.max(cur, s);
        if (next !== cur) changed++;
        dst[i] = dst[i + 1] = dst[i + 2] = next;
        dst[i + 3] = 255;
      }
      maskCtx.putImageData(dstImg, 0, 0);
      invalidateActiveTint();
      pushUndo();
      scheduleRender();
      return changed;
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  async function runSam3TextFind() {
    if (st.aiBusy) return;
    let raw = String(inpFind.value || "").trim();
    if (!raw) {
      setAiStatus('Type an object name (e.g. "necklace" or "-face")', "err");
      inpFind.focus();
      return;
    }
    let op = st.aiSign;
    if (raw.startsWith("-")) {
      op = "sub";
      raw = raw.slice(1).trim();
    } else if (raw.startsWith("+")) {
      op = "add";
      raw = raw.slice(1).trim();
    }
    if (!raw) return;

    setAiBusy(true);
    setAiStatus(`SAM 3 finding "${raw}"...`, "busy");
    try {
      const resp = await api.fetchApi("/frame_mask_editor/sam3_text", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          node_id: nodeId,
          wired,
          media_file: mediaFile || "",
          source_mode: sourceMode || "input folder",
          frame_index: curFrame,
          prompt: raw,
          threshold: st.aiThresh,
          pick_mode: st.aiPickMode,
        }),
      });
      if (!resp.ok) {
        const err = await resp.json().catch(() => ({ error: resp.statusText }));
        setAiStatus(err.error || "SAM 3 search failed", "err");
        return;
      }
      const count = parseInt(resp.headers.get("X-FME-Count") || "0", 10);
      const score = parseFloat(resp.headers.get("X-FME-Score") || "0");
      const ms = resp.headers.get("X-FME-Ms") || "?";
      const blob = await resp.blob();
      if (count <= 0) {
        setAiStatus(`0 found for "${raw}" (${ms}ms) — lower Sure`, "err");
        return;
      }
      await applyPngMaskBlob(blob, op);
      const act = op === "sub" ? "Subtracted" : "Added";
      setAiStatus(`${act} ${count} · ${Math.round(score * 100)}% (${ms}ms)`, "ok");
    } catch (err) {
      setAiStatus(`SAM 3 error: ${err.message}`, "err");
    } finally {
      setAiBusy(false);
    }
  }

  async function runSam3Pick(points, isSub, isStroke) {
    if (st.aiBusy || !points.length) return;
    setAiBusy(true);
    setAiStatus(isStroke ? "SAM 3 stroke segmenting..." : "SAM 3 picking object...", "busy");
    try {
      const resp = await api.fetchApi("/frame_mask_editor/sam3_pick", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          node_id: nodeId,
          wired,
          media_file: mediaFile || "",
          source_mode: sourceMode || "input folder",
          frame_index: curFrame,
          points: points.map((pt) => [pt.x, pt.y]),
          mode: isStroke ? "stroke" : "click",
        }),
      });
      if (!resp.ok) {
        const err = await resp.json().catch(() => ({ error: resp.statusText }));
        setAiStatus(err.error || "SAM 3 pick failed", "err");
        return;
      }
      const found = resp.headers.get("X-FME-Found") === "1";
      const ms = resp.headers.get("X-FME-Ms") || "?";
      const blob = await resp.blob();
      if (!found) {
        setAiStatus(`Nothing found there (${ms}ms)`, "err");
        return;
      }
      await applyPngMaskBlob(blob, isSub ? "sub" : "add");
      setAiStatus(`${isSub ? "Subtracted" : "Picked"} object (${ms}ms)`, "ok");
    } catch (err) {
      setAiStatus(`SAM 3 error: ${err.message}`, "err");
    } finally {
      setAiBusy(false);
    }
  }

  async function runBirefnetPick(target) {
    if (st.aiBusy) return;
    setAiBusy(true);
    setAiStatus(`BiRefNet ${target}...`, "busy");
    try {
      const resp = await api.fetchApi("/frame_mask_editor/birefnet_pick", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          node_id: nodeId,
          wired,
          media_file: mediaFile || "",
          source_mode: sourceMode || "input folder",
          frame_index: curFrame,
          target,
          model_name: birefnetModel || "auto",
        }),
      });
      if (!resp.ok) {
        const err = await resp.json().catch(() => ({ error: resp.statusText }));
        setAiStatus(err.error || "BiRefNet failed", "err");
        return;
      }
      const ms = resp.headers.get("X-FME-Ms") || "?";
      const blob = await resp.blob();
      await applyPngMaskBlob(blob, st.aiSign);
      setAiStatus(`${st.aiSign === "sub" ? "Subtracted" : "Added"} ${target} (${ms}ms)`, "ok");
    } catch (err) {
      setAiStatus(`BiRefNet error: ${err.message}`, "err");
    } finally {
      setAiBusy(false);
    }
  }

  async function runSam3MultiPointRefresh() {
    if (!samPosPins.length) {
      samCandHasMask = false;
      syncSamBar();
      renderViewport();
      return;
    }
    if (st.aiBusy) return;
    setAiBusy(true);
    setAiStatus(`SAM 3 refining (+${samPosPins.length} / −${samNegPins.length})...`, "busy");
    try {
      const resp = await api.fetchApi("/frame_mask_editor/sam3_pick", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          node_id: nodeId,
          wired,
          media_file: mediaFile || "",
          source_mode: sourceMode || "input folder",
          frame_index: curFrame,
          points: samPosPins.map((pt) => [pt.x, pt.y]),
          neg_points: samNegPins.map((pt) => [pt.x, pt.y]),
          mode: "click",
        }),
      });
      if (!resp.ok) {
        const err = await resp.json().catch(() => ({ error: resp.statusText }));
        setAiStatus(err.error || "SAM 3 refine failed", "err");
        return;
      }
      const found = resp.headers.get("X-FME-Found") === "1";
      const ms = resp.headers.get("X-FME-Ms") || "?";
      const blob = await resp.blob();
      if (!found) {
        samCandHasMask = false;
        setAiStatus(`Nothing found (${ms}ms) — add another + pin`, "err");
        syncSamBar();
        renderViewport();
        return;
      }
      const url = URL.createObjectURL(blob);
      try {
        const im = await new Promise((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = reject;
          el.src = url;
        });
        samCandCanvas.width = imgW;
        samCandCanvas.height = imgH;
        samCandCtx.clearRect(0, 0, imgW, imgH);
        samCandCtx.drawImage(im, 0, 0, imgW, imgH);
        samCandHasMask = true;
        samCandTintDirty = true;
        setAiStatus(`Refine ready (+${samPosPins.length}/−${samNegPins.length} · ${ms}ms) — Enter to bake`, "ok");
      } finally {
        URL.revokeObjectURL(url);
      }
      syncSamBar();
      scheduleRender();
    } catch (err) {
      setAiStatus(`SAM 3 refine error: ${err.message}`, "err");
    } finally {
      setAiBusy(false);
    }
  }

  function clearSamMultiPins(shouldRender = true) {
    samPosPins = [];
    samNegPins = [];
    samPinHistory = [];
    samCandHasMask = false;
    syncSamBar();
    if (shouldRender) renderViewport();
  }

  function commitSamMultiCandidate(mode = "add") {
    if (!samCandHasMask) return;
    promoteTrackedToKeyframe();
    const src = samCandCtx.getImageData(0, 0, imgW, imgH).data;
    const dstImg = maskCtx.getImageData(0, 0, imgW, imgH);
    const dst = dstImg.data;
    const isSub = mode === "sub";
    for (let i = 0; i < dst.length; i += 4) {
      const s = src[i];
      if (s === 0) continue;
      const cur = dst[i];
      const next = isSub ? Math.max(0, cur - s) : Math.max(cur, s);
      dst[i] = dst[i + 1] = dst[i + 2] = next;
      dst[i + 3] = 255;
    }
    maskCtx.putImageData(dstImg, 0, 0);
    invalidateActiveTint();
    pushUndo();
    setAiStatus(`${isSub ? "Subtracted" : "Baked"} multi-point SAM mask (+${samPosPins.length}/−${samNegPins.length})`, "ok");
    clearSamMultiPins(true);
  }

  // Helper: upload dirty Include & Exclude buffers so Track Clip or Save sees exact latest strokes
  async function flushDirtyBuffersToServer() {
    stashCurrentFrame();
    const tmp = document.createElement("canvas");
    tmp.width = imgW;
    tmp.height = imgH;
    const tctx = tmp.getContext("2d");

    const flushStore = async (store, prefix) => {
      const outMap = {};
      for (const [k, fn] of Object.entries(store.saved)) {
        const fi = parseInt(k, 10);
        if (!Number.isFinite(fi) || store.del.has(fi)) continue;
        if (!store.bufs.has(fi)) outMap[String(fi)] = fn;
      }
      const sorted = Array.from(store.bufs.entries()).sort((a, b) => a[0] - b[0]);
      for (const [fi, entry] of sorted) {
        if (!entry || !entry.imageData || !hasNonEmptyMask(entry.imageData)) continue;
        if (!entry.dirty && store.saved[String(fi)] && !store.del.has(fi)) {
          outMap[String(fi)] = store.saved[String(fi)];
          continue;
        }
        tctx.putImageData(entry.imageData, 0, 0);
        const blob = await new Promise((resolve) => tmp.toBlob(resolve, "image/png"));
        const form = new FormData();
        form.append("node_id", String(nodeId));
        form.append("frame_index", String(fi));
        form.append("mask", blob, `${prefix}_f${fi}.png`);
        const resp = await api.fetchApi("/frame_mask_editor/save_mask", { method: "POST", body: form });
        const data = await resp.json();
        if (!data.ok) throw new Error(data.error || `Failed to save ${prefix} frame ${fi}`);
        outMap[String(fi)] = data.mask_file;
        store.saved[String(fi)] = data.mask_file;
        entry.dirty = false;
      }
      return outMap;
    };

    const finalKfMap = await flushStore({ saved: savedKfFiles, bufs: kfBuffers, del: deletedKfs }, "mask");
    const finalExcMap = await flushStore({ saved: savedExcFiles, bufs: excBuffers, del: deletedExcs }, "exc");
    curFrameDirty = false;
    return { finalKfMap, finalExcMap };
  }

  async function fetchTrackedFrameFor(idx) {
    if (trackedGrayTimer) { clearTimeout(trackedGrayTimer); trackedGrayTimer = 0; }
    if (!trackedViewActive || !trackedObjects.length) {
      trackedOverlayImg = null;
      trackedGrayImg = null;
      return;
    }
    const seq = ++trackedFetchSeq;
    const idsStr = formatIdFilterSet(selectedObjIds, trackedObjects);
    const qOv = new URLSearchParams({
      node_id: String(nodeId),
      index: String(idx),
      include_ids: idsStr,
      layer: "id_overlay",
      t: String(Date.now()),
    });

    const loadImg = (url) => new Promise((resolve) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => resolve(null);
      el.src = url;
    });

    const ovIm = await loadImg(api.apiURL(`/frame_mask_editor/tracked_mask?${qOv.toString()}`));
    if (seq !== trackedFetchSeq || idx !== curFrame) return;
    trackedOverlayImg = ovIm;
    trackedGrayImg = null;
    trackedCutoutDirty = true;
    scheduleRender();

    // Defer fetching full-res grayscale tracked matte until scrubbing settles (cuts network load in half!)
    trackedGrayTimer = setTimeout(async () => {
      trackedGrayTimer = 0;
      if (seq !== trackedFetchSeq || idx !== curFrame || !trackedViewActive) return;
      const qGray = new URLSearchParams({
        node_id: String(nodeId),
        index: String(idx),
        include_ids: idsStr,
        layer: "include",
        t: String(Date.now()),
      });
      const grIm = await loadImg(api.apiURL(`/frame_mask_editor/tracked_mask?${qGray.toString()}`));
      if (seq !== trackedFetchSeq || idx !== curFrame) return;
      trackedGrayImg = grIm;
      trackedCutoutDirty = true;
      if (st.viewMode === "bw" || st.viewMode === "cutout") scheduleRender();
    }, 130);
  }

  async function runLiveTrackClip() {
    if (st.aiBusy || totalFrames <= 1) return;
    setAiBusy(true);
    btnTrackClip.textContent = "⏳ Tracking...";
    setAiStatus("Running SAM 3.1 bidirectional clip tracking...", "busy");
    try {
      const { finalKfMap, finalExcMap } = await flushDirtyBuffersToServer();
      const resp = await api.fetchApi("/frame_mask_editor/track_clip", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          node_id: nodeId,
          wired,
          media_file: mediaFile || "",
          source_mode: sourceMode || "input folder",
          frame_index: curFrame,
          mask_file: finalKfMap[String(curFrame)] || "",
          keyframe_masks: finalKfMap,
          exclude_masks: finalExcMap,
          empty_frames: formatEmptyFramesSet(emptyFramesSet),
          track_new_prompt: curTrackPrompt || "",
          exclude_prompt: curExcPrompt || "",
          exclude_mode: curExcludeMode,
          track_det_threshold: Number(trackDetThreshold ?? 0.45),
          max_objects: Number(maxObjects ?? 12),
          detect_interval: Number(detectInterval ?? 2),
          mask_combine_mode: maskCombineMode || "replace_with_painted",
          threshold: Number(polishConfig?.threshold ?? 0.5),
          min_island_area: Number(polishConfig?.minIslandArea ?? 64),
          fill_pinholes_px: Number(polishConfig?.fillPinholesPx ?? 32),
          edge_refine: String(polishConfig?.edgeRefine || "smooth_edges"),
          birefnet_model: birefnetModel || "auto",
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        setAiStatus(data.error || "Track Clip failed", "err");
        return;
      }
      trackedObjects = Array.isArray(data.objects) ? data.objects : [];
      selectedObjIds = new Set(trackedObjects.map((o) => Number(o.id)));
      trackedViewActive = true;
      editedMasksSinceTrack = false;
      syncObjBar();
      await fetchTrackedFrameFor(curFrame);
      const sec = ((data.ms || 0) / 1000).toFixed(1);
      const tag = data.cached ? "cached" : `${sec}s`;
      const warnTxt = Array.isArray(data.exclude_warnings) && data.exclude_warnings.length
        ? ` · ⚠ ${data.exclude_warnings[0]}`
        : "";
      setAiStatus(`Tracked ${data.frame_count}f · ${trackedObjects.length} ID(s) (${tag})${warnTxt}`, "ok");
    } catch (err) {
      setAiStatus(`Track Clip error: ${err.message}`, "err");
    } finally {
      btnTrackClip.textContent = "▶ Track Clip";
      setAiBusy(false);
    }
  }

  async function runPolishPreview() {
    if (!frameReady || !imgObj) return;
    setAiStatus(`Previewing ${polishEdgeRefine}...`, "busy");
    try {
      const blob = await new Promise((resolve) => maskCanvas.toBlob(resolve, "image/png"));
      if (!blob) return;
      const form = new FormData();
      form.append("node_id", String(nodeId));
      form.append("wired", wired ? "1" : "0");
      form.append("media_file", mediaFile || "");
      form.append("source_mode", sourceMode || "input folder");
      form.append("frame_index", String(curFrame));
      form.append("edge_refine", polishEdgeRefine);
      form.append("sec_binarize", polishConfig?.secBinarize === false ? "0" : "1");
      form.append("threshold", String(polishConfig?.threshold ?? 0.5));
      form.append("min_island_area", String(polishConfig?.minIslandArea ?? 64));
      form.append("fill_pinholes_px", String(polishConfig?.fillPinholesPx ?? 32));
      form.append("edge_grow_px", String(polishConfig?.edgeGrowPx ?? 0));
      form.append("feather_px", String(polishConfig?.featherPx ?? 0));
      form.append("birefnet_model", birefnetModel || "auto");
      form.append("mask", blob, "preview.png");
      const resp = await api.fetchApi("/frame_mask_editor/preview_polish", { method: "POST", body: form });
      if (!resp.ok) {
        const err = await resp.json().catch(() => ({ error: resp.statusText }));
        setAiStatus(err.error || "Polish preview failed", "err");
        return;
      }
      const ms = resp.headers.get("X-FME-Ms") || "?";
      const outBlob = await resp.blob();
      const url = URL.createObjectURL(outBlob);
      try {
        const im = await new Promise((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = reject;
          el.src = url;
        });
        polishCanvas.width = imgW;
        polishCanvas.height = imgH;
        polishCtx.clearRect(0, 0, imgW, imgH);
        polishCtx.drawImage(im, 0, 0, imgW, imgH);
        polishHasResult = true;
        polishTintDirty = true;
        setAiStatus(`✨ Polish (${polishEdgeRefine}) ready (${ms}ms) — drag split bar to compare`, "ok");
      } finally {
        URL.revokeObjectURL(url);
      }
      scheduleRender();
    } catch (err) {
      setAiStatus(`Polish preview error: ${err.message}`, "err");
    }
  }

  (async () => {
    try {
      const resp = await api.fetchApi(`/frame_mask_editor/ai_status?node_id=${encodeURIComponent(String(nodeId))}`);
      const d = await resp.json();
      const parts = [];
      if (d.sam3_ready) parts.push(d.has_sam3_wired ? "SAM 3 Wired" : "SAM 3 Auto");
      if (d.bg_ready) parts.push("BiRefNet Ready");
      if (d.scene_detect) {
        const sd = d.scene_detect;
        if (sd.default_backend && sd.default_backend !== "none") {
          detectBackend = sd.default_backend;
          selDetectBackend.value = detectBackend;
        }
        const optF2 = selDetectBackend.querySelector('option[value="florence2"]');
        const optQw = selDetectBackend.querySelector('option[value="qwenvl"]');
        if (optF2) optF2.disabled = !sd.florence2_ready;
        if (optQw) optQw.disabled = !sd.qwenvl_ready;
        if (!sd.florence2_ready && !sd.qwenvl_ready) {
          btnDetectScene.title = "No Florence-2 or Qwen3-VL model found under ComfyUI/models/LLM/.";
        }
      }
      if (d.has_track_cache && Array.isArray(d.track_objects) && d.track_objects.length) {
        trackedObjects = d.track_objects;
        selectedObjIds = parseIdFilterStr(trackObjectIds, trackedObjects);
        trackedViewActive = true;
        syncObjBar();
        fetchTrackedFrameFor(curFrame);
        parts.push(`Cache: ${trackedObjects.length} ID(s)`);
      }
      setAiStatus(parts.length ? parts.join(" · ") : "Wire SAM 3 / BiRefNet for AI Pick", parts.length ? "ok" : "");
    } catch {
      setAiStatus("AI Ready", "");
    }
  })();

  aiBar.append(btnAiSign, inpFind, btnFind, lAiThr.el, btnAiPickMode, aiSep1, selDetectBackend, btnDetectScene, btnNameClick, aiSepDetect, btnSubj, btnBg, btnFreeVram, aiStatusEl);

  // --- Contextual SAM-Verified Detected Object Labels Bar ---
  const detectBar = document.createElement("div");
  detectBar.className = "fme-detect-bar hidden";

  const detectBarLbl = document.createElement("span");
  detectBarLbl.style.cssText = "font-weight:700;color:#7dd3fc;white-space:nowrap;";
  detectBarLbl.textContent = "SAM Labels:";

  const detectPillsWrap = document.createElement("div");
  detectPillsWrap.className = "fme-kf-chips";

  const getSelectedDetectItem = () => {
    if (!detectItems.length) return null;
    const hit = detectItems.find((it) => Number(it.id) === detectSelectedId);
    return hit || detectItems[0];
  };

  const btnDetUseFind = document.createElement("button");
  btnDetUseFind.type = "button";
  btnDetUseFind.className = "fme-m-btn";
  btnDetUseFind.textContent = "→ Find";
  btnDetUseFind.title = "Put the selected SAM-verified label into the SAM 3 Find box and run text find.";
  btnDetUseFind.onclick = () => {
    const it = getSelectedDetectItem();
    if (!it) return;
    inpFind.value = it.label;
    runSam3TextFind();
  };

  const btnDetAddTrack = document.createElement("button");
  btnDetAddTrack.type = "button";
  btnDetAddTrack.className = "fme-m-btn track";
  btnDetAddTrack.textContent = "+ Track";
  btnDetAddTrack.title = "Add the selected SAM-verified label to Auto-detect / Video Track Prompt (saved when you click Save Mask).";
  btnDetAddTrack.onclick = () => {
    const it = getSelectedDetectItem();
    if (!it) return;
    curTrackPrompt = appendCommaTerm(curTrackPrompt, it.label);
    curVideoMode = "sam3_track_video";
    editedMasksSinceTrack = true;
    syncModalMode();
    setAiStatus(`Added "${it.label}" to Track Prompt (${curTrackPrompt})`, "ok");
  };

  const btnDetAddExc = document.createElement("button");
  btnDetAddExc.type = "button";
  btnDetAddExc.className = "fme-m-btn";
  btnDetAddExc.textContent = "− Exc";
  btnDetAddExc.title = "Add the selected SAM-verified label to Exclude Distractor Prompt (saved when you click Save Mask).";
  btnDetAddExc.onclick = () => {
    const it = getSelectedDetectItem();
    if (!it) return;
    curExcPrompt = appendCommaTerm(curExcPrompt, it.label);
    editedMasksSinceTrack = true;
    setAiStatus(`Added "${it.label}" to Exclude Prompt (${curExcPrompt})`, "ok");
  };

  const btnDetToggleOv = document.createElement("button");
  btnDetToggleOv.type = "button";
  btnDetToggleOv.className = "fme-m-btn active";
  btnDetToggleOv.textContent = "👁 Labels";
  btnDetToggleOv.title = "Show or hide the floating object names & boxes on the canvas.";
  btnDetToggleOv.onclick = () => {
    detectShowOverlay = !detectShowOverlay;
    btnDetToggleOv.classList.toggle("active", detectShowOverlay);
    scheduleRender();
  };

  const btnDetClear = document.createElement("button");
  btnDetClear.type = "button";
  btnDetClear.className = "fme-m-btn";
  btnDetClear.textContent = "✕";
  btnDetClear.title = "Clear detected object labels overlay.";
  btnDetClear.onclick = () => clearSceneDetections(true);

  detectBar.append(detectBarLbl, detectPillsWrap, btnDetUseFind, btnDetAddTrack, btnDetAddExc, btnDetToggleOv, btnDetClear);

  function syncDetectBar() {
    const show = detectItems.length > 0;
    detectBar.classList.toggle("hidden", !show);
    if (!show) return;
    detectBarLbl.textContent = detectIsClickLookup
      ? `Click Match (${detectItems.length}):`
      : `SAM Labels (${detectItems.length}):`;
    btnDetToggleOv.classList.toggle("active", detectShowOverlay);
    btnDetAddTrack.style.display = totalFrames > 1 ? "inline-flex" : "none";
    btnDetAddExc.style.display = totalFrames > 1 ? "inline-flex" : "none";

    detectPillsWrap.innerHTML = "";
    detectItems.forEach((it) => {
      const iid = Number(it.id);
      const col = ID_PALETTE_HEX[iid % ID_PALETTE_HEX.length];
      const pill = document.createElement("span");
      pill.className = "fme-det-pill" + (iid === detectSelectedId ? " selected" : "");
      const aliasStr = Array.isArray(it.aliases) && it.aliases.length
        ? `\nAlso matches: ${it.aliases.map((a) => `${a.label} (${Math.round(a.score * 100)}%)`).join(", ")}`
        : "";
      const recStr = typeof it.click_recall === "number" ? ` · Covers ${Math.round(it.click_recall * 100)}% of click` : "";
      pill.title = `SAM 3 verified "${it.label}" (${Math.round((it.score || 0) * 100)}%${it.count > 1 ? ` · ${it.count} instances` : ""}${recStr})${aliasStr}\nLMB: apply mask (${st.aiSign === "sub" ? "−" : "+"}) · Shift+LMB: subtract · Click ↗ to copy name only`;

      const dot = document.createElement("span");
      dot.className = "ddot";
      dot.style.background = col;
      const lbl = document.createElement("span");
      lbl.textContent = it.label;
      const sc = document.createElement("span");
      sc.className = "dscore";
      sc.textContent = `${Math.round((it.score || 0) * 100)}%${it.count > 1 ? ` ×${it.count}` : ""}`;
      const copyBtn = document.createElement("span");
      copyBtn.className = "dcopy";
      copyBtn.textContent = "↗";
      copyBtn.title = `Copy exact SAM label "${it.label}" to Find box without masking yet`;
      copyBtn.onclick = (e) => {
        e.stopPropagation();
        detectSelectedId = iid;
        inpFind.value = it.label;
        syncDetectBar();
        setAiStatus(`Selected exact SAM label "${it.label}" — click Find, +Track, or −Exc`, "ok");
        scheduleRender();
      };

      pill.onmouseenter = () => {
        detectHoverId = iid;
        scheduleRender();
      };
      pill.onmouseleave = () => {
        if (detectHoverId === iid) {
          detectHoverId = -1;
          scheduleRender();
        }
      };
      pill.onclick = (e) => {
        e.stopPropagation();
        applyDetectedItemMask(it, e.shiftKey ? "sub" : null);
      };
      pill.append(dot, lbl, sc, copyBtn);
      detectPillsWrap.appendChild(pill);
    });
  }

  // --- Contextual LAB Color Wand (W) & Smart Color Brush (C) Sub-Bar ---
  const labBar = document.createElement("div");
  labBar.className = "fme-lab-bar hidden";

  function makeLabRange(label, min, max, step, get, set, fmt, tip) {
    const wrap = document.createElement("label");
    wrap.className = "fme-lab-ctl";
    wrap.title = tip;
    const sp = document.createElement("span"); sp.textContent = label;
    const inp = document.createElement("input");
    inp.type = "range"; inp.min = String(min); inp.max = String(max); inp.step = String(step);
    const val = document.createElement("b");
    inp.oninput = () => { set(parseFloat(inp.value)); val.textContent = fmt(get()); };
    wrap.append(sp, inp, val);
    return { el: wrap, sync: () => { inp.value = String(get()); val.textContent = fmt(get()); } };
  }

  const lTol = makeLabRange(
    "Tolerance", 1, 60, 1, () => st.labTol, (v) => { st.labTol = v; }, (v) => `${Math.round(v)}`,
    "Max weighted CIELAB color distance to include (12-18 ideal for beads & threads)."
  );
  const lLuma = makeLabRange(
    "Luma Wt", 0.0, 1.0, 0.05, () => st.labLumaW, (v) => { st.labLumaW = v; }, (v) => v.toFixed(2),
    "Sensitivity to brightness/shadows. Keep 0.25-0.40 for colored beads/threads across shadows; 0.75-1.00 for white/silver/black details."
  );
  const lFall = makeLabRange(
    "Falloff", 0, 10, 1, () => st.labFalloff, (v) => { st.labFalloff = v; }, (v) => `${Math.round(v)}`,
    "Soft boundary feather (0 = crisp binary 255 for SeC-4B; 2-5 = smooth anti-aliased edge for MatAnyone 2)."
  );

  const btnLabContig = document.createElement("button");
  btnLabContig.className = "fme-m-btn";
  btnLabContig.textContent = "Contiguous";
  btnLabContig.title = "Wand (W): ON flood-fills connected pixels; OFF selects matching color inside a local radius (or whole frame).";
  btnLabContig.onclick = () => { st.labContiguous = !st.labContiguous; syncLabBar(); };

  const btnLabAuto = document.createElement("button");
  btnLabAuto.className = "fme-m-btn";
  btnLabAuto.textContent = "Auto-Sample";
  btnLabAuto.title = "Smart Brush (C): ON samples 3x3 median color under cursor on each stroke if no Shift+Click swatches are locked.";
  btnLabAuto.onclick = () => { st.labAutoSample = !st.labAutoSample; syncLabBar(); };

  const labSwRow = document.createElement("div");
  labSwRow.className = "fme-lab-swatches";
  labSwRow.title = "Active Shift+Click reference color swatches (up to 6).";

  const btnClearSw = document.createElement("button");
  btnClearSw.className = "fme-m-btn";
  btnClearSw.textContent = "Clear Swatches ×";
  btnClearSw.title = "Clear all locked Shift+Click LAB swatches.";
  btnClearSw.onclick = () => { st.labSwatches = []; syncLabBar(); };

  const labHint = document.createElement("span");
  labHint.className = "fme-lab-hint";

  labBar.append(lTol.el, lLuma.el, lFall.el, btnLabContig, btnLabAuto, labSwRow, btnClearSw, labHint);

  function syncLabBar() {
    const isLab = st.tool === "wand" || st.tool === "smartbrush";
    labBar.classList.toggle("hidden", !isLab);
    if (!isLab) return;
    lTol.sync(); lLuma.sync(); lFall.sync();
    btnLabContig.style.display = st.tool === "wand" ? "inline-flex" : "none";
    btnLabContig.classList.toggle("active", st.labContiguous);
    btnLabAuto.style.display = st.tool === "smartbrush" ? "inline-flex" : "none";
    btnLabAuto.classList.toggle("active", st.labAutoSample);
    labSwRow.innerHTML = "";
    st.labSwatches.forEach((sw, idx) => {
      const chip = document.createElement("span");
      chip.className = "fme-lab-chip";
      chip.style.background = `rgb(${sw.rgb[0]},${sw.rgb[1]},${sw.rgb[2]})`;
      chip.title = `Swatch #${idx + 1} RGB(${sw.rgb.join(",")}) — click to remove`;
      chip.style.cursor = "pointer";
      chip.onclick = () => { st.labSwatches.splice(idx, 1); syncLabBar(); };
      labSwRow.appendChild(chip);
    });
    btnClearSw.style.display = st.labSwatches.length ? "inline-flex" : "none";
    labHint.textContent = st.tool === "wand"
      ? "Click to select · Shift+Click adds swatch · − Subtract cuts"
      : "Shift+Click locks swatch · Sweep wide · Alt/Right-drag = Smart Erase";
  }

  // --- Multi-Keyframe, Dual-Layer & Empty-Break Strip ---
  const kfBar = document.createElement("div");
  kfBar.className = "fme-kf-bar";

  const layerSeg = document.createElement("div");
  layerSeg.className = "fme-layer-seg";
  const btnLayerInc = document.createElement("button");
  btnLayerInc.type = "button";
  btnLayerInc.className = "fme-layer-btn inc on";
  btnLayerInc.textContent = "● Include (+)";
  btnLayerInc.title = "Paint positive subject keyframes (tracked and included in final mask).";
  btnLayerInc.onclick = () => setActiveLayer("include");

  const btnLayerExc = document.createElement("button");
  btnLayerExc.type = "button";
  btnLayerExc.className = "fme-layer-btn exc";
  btnLayerExc.textContent = "● Exclude (−)";
  btnLayerExc.title = "Paint negative masks (Safe Track tracks separate distractors with subject-protection guards; Local Only cuts strictly on painted frames).";
  btnLayerExc.onclick = () => setActiveLayer("exclude");
  layerSeg.append(btnLayerInc, btnLayerExc);

  const btnExcMode = document.createElement("button");
  btnExcMode.type = "button";
  btnExcMode.className = "fme-m-btn";
  btnExcMode.style.height = "24px";
  btnExcMode.onclick = () => {
    curExcludeMode = curExcludeMode === "local_frames_only" ? "track_distractor_safe" : "local_frames_only";
    editedMasksSinceTrack = true;
    syncKfStrip();
    setAiStatus(
      curExcludeMode === "local_frames_only"
        ? "Exclude mode: Local Frames Only (strictly subtracts on painted frames, zero drift)"
        : "Exclude mode: Safe Track (tracks distractors with subject-collision & runaway guards)",
      "ok"
    );
  };

  const btnEmptyBreak = document.createElement("button");
  btnEmptyBreak.type = "button";
  btnEmptyBreak.className = "fme-m-btn";
  btnEmptyBreak.textContent = "⛔ Empty Break";
  btnEmptyBreak.title = "Mark this frame as an Empty Stop Barrier (for yanked/absent objects): positive tracking strictly halts here so the mask never ghosts across empty frames.";
  btnEmptyBreak.onclick = () => {
    editedMasksSinceTrack = true;
    if (emptyFramesSet.has(curFrame)) {
      emptyFramesSet.delete(curFrame);
      setAiStatus(`Removed Empty Break at F${curFrame}`, "ok");
    } else {
      emptyFramesSet.add(curFrame);
      // Clear any Include mask on this frame so it's strictly empty
      kfBuffers.delete(curFrame);
      deletedKfs.add(curFrame);
      delete savedKfFiles[String(curFrame)];
      if (activeLayer === "include" && frameReady) {
        maskCtx.fillStyle = "#000000";
        maskCtx.fillRect(0, 0, imgW, imgH);
        invalidateActiveTint(false);
        undoStack = [maskCtx.getImageData(0, 0, imgW, imgH)];
        redoStack = [];
      } else if (activeLayer === "exclude" && frameReady) {
        otherLayerCtx.fillStyle = "#000000";
        otherLayerCtx.fillRect(0, 0, imgW, imgH);
        invalidateOtherTint(false);
      }
      setAiStatus(`⛔ Empty Stop Barrier set at F${curFrame} — propagation halts cleanly here`, "ok");
    }
    syncKfStrip();
    scheduleRender();
  };

  const kfLbl = document.createElement("span");
  kfLbl.style.cssText = "font-weight:700;color:#7ea0aa;";
  kfLbl.textContent = "Keyframes (0):";

  const kfChipsWrap = document.createElement("div");
  kfChipsWrap.className = "fme-kf-chips";

  const btnCopyPrevKf = document.createElement("button");
  btnCopyPrevKf.type = "button";
  btnCopyPrevKf.className = "fme-m-btn";
  btnCopyPrevKf.textContent = "📋 Copy Nearest";
  btnCopyPrevKf.title = "Copy the nearest painted keyframe of the active layer onto this frame.";
  btnCopyPrevKf.onclick = async () => {
    const store = activeStore();
    const kfs = listIndicesFromStore(store).filter((f) => f !== curFrame);
    if (!kfs.length || !frameReady) return;
    let nearest = kfs[0];
    let bestD = Math.abs(nearest - curFrame);
    for (const f of kfs) {
      const d = Math.abs(f - curFrame);
      if (d < bestD) { bestD = d; nearest = f; }
    }
    if (store.bufs.has(nearest)) {
      maskCtx.putImageData(store.bufs.get(nearest).imageData, 0, 0);
      invalidateActiveTint();
      pushUndo(true);
      scheduleRender();
      setAiStatus(`Copied ${activeLayer} mask from Frame ${nearest}`, "ok");
    } else if (store.saved[String(nearest)]) {
      const mq = new URLSearchParams({
        node_id: String(nodeId),
        mask_file: store.saved[String(nearest)],
        index: String(nearest),
        fallback_wired: "0",
        t: String(Date.now()),
      });
      const mim = new Image();
      mim.onload = () => {
        maskCtx.fillStyle = "#000000";
        maskCtx.fillRect(0, 0, imgW, imgH);
        maskCtx.drawImage(mim, 0, 0, imgW, imgH);
        invalidateActiveTint();
        pushUndo(true);
        scheduleRender();
        setAiStatus(`Copied ${activeLayer} mask from Frame ${nearest}`, "ok");
      };
      mim.src = api.apiURL(`/frame_mask_editor/mask?${mq.toString()}`);
    }
  };

  const singleLayerHint = document.createElement("span");
  singleLayerHint.className = "fme-lab-hint";
  singleLayerHint.textContent = "Single-Frame Seed Mode · Paint Exclude (−) to non-destructively cut out parts of Include (+) on this frame";

  kfBar.append(layerSeg);
  if (totalFrames > 1) kfBar.append(btnExcMode, btnEmptyBreak);
  kfBar.append(kfLbl, kfChipsWrap, btnCopyPrevKf, singleLayerHint);

  function syncModalMode() {
    const isTrack = curVideoMode === "sam3_track_video" && totalFrames > 1;
    btnModeSingle.classList.toggle("on", curVideoMode !== "sam3_track_video");
    btnModeTrack.classList.toggle("on", curVideoMode === "sam3_track_video");
    btnTrackClip.style.display = isTrack ? "inline-flex" : "none";
    btnEmptyBreak.style.display = isTrack ? "inline-flex" : "none";
    kfLbl.style.display = isTrack ? "inline" : "none";
    kfChipsWrap.style.display = isTrack ? "inline-flex" : "none";
    singleLayerHint.style.display = isTrack ? "none" : "inline";
    syncKfStrip();
    syncObjBar();
    setTimeout(() => { resizeViewCanvas(); scheduleRender(); }, 0);
  }

  function syncKfStrip() {
    const isTrack = curVideoMode === "sam3_track_video" && totalFrames > 1;
    btnLayerInc.classList.toggle("on", activeLayer === "include");
    btnLayerExc.classList.toggle("on", activeLayer === "exclude");
    btnEmptyBreak.classList.toggle("danger-on", emptyFramesSet.has(curFrame));
    btnEmptyBreak.textContent = emptyFramesSet.has(curFrame) ? "⛔ Empty ON" : "⛔ Empty Break";

    const kfs = listActiveKeyframeIndices();
    const excs = listActiveExcludeIndices();
    const emps = Array.from(emptyFramesSet).sort((a, b) => a - b);
    const showExcMode = isTrack && (activeLayer === "exclude" || excs.length > 0);
    btnExcMode.style.display = showExcMode ? "inline-flex" : "none";
    btnExcMode.textContent = curExcludeMode === "local_frames_only" ? "− Local Only" : "− Safe Track";
    btnExcMode.classList.toggle("active", curExcludeMode === "local_frames_only");
    btnExcMode.title = curExcludeMode === "local_frames_only"
      ? "Local Frames Only: painted Exclude (−) masks cut ONLY on the exact frames you painted them. Click to switch to Safe Track."
      : "Safe Track: tracks separate distractor objects across video with runaway-area & positive-subject collision protection. Click to switch to Local Only.";
    const totalSpecial = kfs.length + excs.length + emps.length;

    kfLbl.textContent = `KF (${kfs.length}${excs.length ? ` · −${excs.length}` : ""}${emps.length ? ` · ⛔${emps.length}` : ""}):`;
    btnSave.textContent = isTrack && kfs.length > 1 ? `✓ Save (${kfs.length} KF)` : "✓ Save Mask";
    const curStoreList = activeLayer === "exclude" ? excs : kfs;
    btnCopyPrevKf.style.display = isTrack && curStoreList.some((f) => f !== curFrame) ? "inline-flex" : "none";

    kfChipsWrap.innerHTML = "";
    if (!totalSpecial) {
      const empty = document.createElement("span");
      empty.style.cssText = "color:#5a7780;font-style:italic;";
      empty.textContent = "Paint or SAM-pick on this frame";
      kfChipsWrap.appendChild(empty);
      return;
    }

    // Positive Include keyframes
    kfs.forEach((fi) => {
      const chip = document.createElement("span");
      chip.className = "fme-kf-chip" + (fi === curFrame && activeLayer === "include" ? " active" : "");
      chip.title = `Jump to Include (+) Keyframe F${fi}`;
      const txt = document.createElement("span");
      txt.textContent = `F${fi}`;
      const del = document.createElement("span");
      del.className = "x";
      del.textContent = "×";
      del.title = `Delete Include Keyframe F${fi}`;
      del.onclick = (e) => {
        e.stopPropagation();
        editedMasksSinceTrack = true;
        kfBuffers.delete(fi);
        deletedKfs.add(fi);
        delete savedKfFiles[String(fi)];
        if (fi === curFrame && frameReady) {
          if (activeLayer === "include") {
            maskCtx.fillStyle = "#000000"; maskCtx.fillRect(0, 0, imgW, imgH);
            invalidateActiveTint(false);
            undoStack = [maskCtx.getImageData(0, 0, imgW, imgH)]; redoStack = []; curFrameDirty = true;
          } else {
            otherLayerCtx.fillStyle = "#000000"; otherLayerCtx.fillRect(0, 0, imgW, imgH);
            invalidateOtherTint(false);
          }
          scheduleRender();
        }
        syncKfStrip();
      };
      chip.onclick = () => { if (activeLayer !== "include") setActiveLayer("include"); jumpFrame(fi); };
      chip.append(txt, del);
      kfChipsWrap.appendChild(chip);
    });

    // Empty Stop Barriers
    emps.forEach((fi) => {
      const chip = document.createElement("span");
      chip.className = "fme-kf-chip empty" + (fi === curFrame ? " active" : "");
      chip.title = `Empty Stop Barrier at F${fi} — positive tracking halts cleanly here`;
      const txt = document.createElement("span");
      txt.textContent = `⛔ F${fi}`;
      const del = document.createElement("span");
      del.className = "x";
      del.textContent = "×";
      del.title = `Remove Empty Break at F${fi}`;
      del.onclick = (e) => {
        e.stopPropagation();
        editedMasksSinceTrack = true;
        emptyFramesSet.delete(fi);
        syncKfStrip();
        scheduleRender();
      };
      chip.onclick = () => jumpFrame(fi);
      chip.append(txt, del);
      kfChipsWrap.appendChild(chip);
    });

    // Negative Exclude keyframes
    excs.forEach((fi) => {
      const chip = document.createElement("span");
      chip.className = "fme-kf-chip exc" + (fi === curFrame && activeLayer === "exclude" ? " active" : "");
      chip.title = `Jump to Exclude (−) Distractor Keyframe F${fi}`;
      const txt = document.createElement("span");
      txt.textContent = `− F${fi}`;
      const del = document.createElement("span");
      del.className = "x";
      del.textContent = "×";
      del.title = `Delete Exclude Keyframe F${fi}`;
      del.onclick = (e) => {
        e.stopPropagation();
        editedMasksSinceTrack = true;
        excBuffers.delete(fi);
        deletedExcs.add(fi);
        delete savedExcFiles[String(fi)];
        if (fi === curFrame && frameReady) {
          if (activeLayer === "exclude") {
            maskCtx.fillStyle = "#000000"; maskCtx.fillRect(0, 0, imgW, imgH);
            invalidateActiveTint(false);
            undoStack = [maskCtx.getImageData(0, 0, imgW, imgH)]; redoStack = []; curFrameDirty = true;
          } else {
            otherLayerCtx.fillStyle = "#000000"; otherLayerCtx.fillRect(0, 0, imgW, imgH);
            invalidateOtherTint(false);
          }
          scheduleRender();
        }
        syncKfStrip();
      };
      chip.onclick = () => { if (activeLayer !== "exclude") setActiveLayer("exclude"); jumpFrame(fi); };
      chip.append(txt, del);
      kfChipsWrap.appendChild(chip);
    });
  }

  // --- Tracked Multi-Object ID Manager Bar (visible after Track Clip or cached track) ---
  const objBar = document.createElement("div");
  objBar.className = "fme-obj-bar hidden";
  const objBarLbl = document.createElement("span");
  objBarLbl.style.cssText = "font-weight:700;color:#5eead4;";
  objBarLbl.textContent = "Tracked IDs:";
  const objPillsWrap = document.createElement("div");
  objPillsWrap.className = "fme-kf-chips";
  const btnObjAll = document.createElement("button");
  btnObjAll.className = "fme-m-btn"; btnObjAll.textContent = "All";
  btnObjAll.onclick = () => {
    selectedObjIds = new Set(trackedObjects.map((o) => Number(o.id)));
    syncObjBar();
    fetchTrackedFrameFor(curFrame);
  };
  const btnObjNone = document.createElement("button");
  btnObjNone.className = "fme-m-btn"; btnObjNone.textContent = "None";
  btnObjNone.onclick = () => {
    selectedObjIds = new Set();
    syncObjBar();
    fetchTrackedFrameFor(curFrame);
  };
  const btnToggleTrackedView = document.createElement("button");
  btnToggleTrackedView.className = "fme-m-btn active";
  btnToggleTrackedView.textContent = "👁 Live Track";
  btnToggleTrackedView.title = "Show/hide live tracked masks while scrubbing non-keyframe frames.";
  btnToggleTrackedView.onclick = () => {
    trackedViewActive = !trackedViewActive;
    btnToggleTrackedView.classList.toggle("active", trackedViewActive);
    if (trackedViewActive) fetchTrackedFrameFor(curFrame);
    else { trackedOverlayImg = null; trackedGrayImg = null; renderViewport(); }
  };
  objBar.append(objBarLbl, objPillsWrap, btnObjAll, btnObjNone, btnToggleTrackedView);

  function syncObjBar() {
    const show = curVideoMode === "sam3_track_video" && totalFrames > 1 && trackedObjects.length > 0;
    objBar.classList.toggle("hidden", !show);
    if (!show) return;
    btnToggleTrackedView.classList.toggle("active", trackedViewActive);
    objPillsWrap.innerHTML = "";
    trackedObjects.forEach((o) => {
      const oid = Number(o.id);
      const isOn = selectedObjIds.has(oid);
      const pill = document.createElement("span");
      pill.className = "fme-obj-pill" + (isOn ? "" : " off");
      pill.title = `Click to ${isOn ? "disable" : "enable"} ID ${oid} (${o.label}, ${o.frame_hits} frames) — instant, zero SAM 3 re-run!`;
      const dot = document.createElement("span");
      dot.className = "odot";
      dot.style.background = ID_PALETTE_HEX[oid % ID_PALETTE_HEX.length];
      const txt = document.createElement("span");
      txt.textContent = `ID ${oid} · ${o.label} (${o.frame_hits}f)`;
      pill.onclick = () => {
        if (selectedObjIds.has(oid)) selectedObjIds.delete(oid);
        else selectedObjIds.add(oid);
        syncObjBar();
        fetchTrackedFrameFor(curFrame);
      };
      pill.append(dot, txt);
      objPillsWrap.appendChild(pill);
    });
  }

  // --- Contextual SAM Pick (S) Multi-Point Refine Bar ---
  const samBar = document.createElement("div");
  samBar.className = "fme-lab-bar hidden";
  const btnSamMulti = document.createElement("button");
  btnSamMulti.type = "button";
  btnSamMulti.className = "fme-m-btn";
  btnSamMulti.textContent = "🎯 Multi-Point Refine: OFF";
  btnSamMulti.title = "Toggle Multi-Point Refine Session: drop multiple green (+) and red (−) pins on one object to tighten its boundary live before baking with Enter.";
  btnSamMulti.onclick = () => {
    samMultiMode = !samMultiMode;
    if (!samMultiMode) clearSamMultiPins(true);
    else syncSamBar();
  };
  const samPinCountLbl = document.createElement("span");
  samPinCountLbl.style.cssText = "color:#5eead4;font-weight:700;font-variant-numeric:tabular-nums;";
  const btnSamCommitAdd = document.createElement("button");
  btnSamCommitAdd.className = "fme-m-btn save";
  btnSamCommitAdd.textContent = "✓ Commit (+) [Enter]";
  btnSamCommitAdd.onclick = () => commitSamMultiCandidate("add");
  const btnSamCommitSub = document.createElement("button");
  btnSamCommitSub.className = "fme-m-btn";
  btnSamCommitSub.textContent = "− Sub [Shift+Enter]";
  btnSamCommitSub.onclick = () => commitSamMultiCandidate("sub");
  const btnSamUndoPin = document.createElement("button");
  btnSamUndoPin.className = "fme-m-btn";
  btnSamUndoPin.textContent = "↶ Undo Pin";
  btnSamUndoPin.onclick = () => {
    if (!samPinHistory.length) return;
    const lastKind = samPinHistory.pop();
    if (lastKind === "pos") samPosPins.pop();
    else samNegPins.pop();
    runSam3MultiPointRefresh();
  };
  const btnSamDiscard = document.createElement("button");
  btnSamDiscard.className = "fme-m-btn";
  btnSamDiscard.textContent = "✕ Discard";
  btnSamDiscard.onclick = () => clearSamMultiPins(true);
  const samBarHint = document.createElement("span");
  samBarHint.className = "fme-lab-hint";
  samBar.append(btnSamMulti, samPinCountLbl, btnSamCommitAdd, btnSamCommitSub, btnSamUndoPin, btnSamDiscard, samBarHint);

  function syncSamBar() {
    const isSam = st.tool === "sampick";
    samBar.classList.toggle("hidden", !isSam);
    if (!isSam) return;
    btnSamMulti.classList.toggle("active", samMultiMode);
    btnSamMulti.textContent = samMultiMode ? "🎯 Multi-Point Refine: ON" : "🎯 Multi-Point Refine: OFF";
    const hasPins = samPosPins.length > 0 || samNegPins.length > 0;
    samPinCountLbl.textContent = samMultiMode ? `Pins: +${samPosPins.length} / −${samNegPins.length}` : "";
    btnSamCommitAdd.style.display = samMultiMode && samCandHasMask ? "inline-flex" : "none";
    btnSamCommitSub.style.display = samMultiMode && samCandHasMask ? "inline-flex" : "none";
    btnSamUndoPin.style.display = samMultiMode && hasPins ? "inline-flex" : "none";
    btnSamDiscard.style.display = samMultiMode && hasPins ? "inline-flex" : "none";
    samBarHint.textContent = samMultiMode
      ? "LMB = green (+) pin · RMB / Ctrl = red (−) pin · Enter = Bake · Esc = Discard"
      : "Instant 1-Click or Smart Stroke · Ctrl / RMB subtracts · Enable Multi-Point for +/− pin refining";
  }

  // --- Live Edge-Polish Preview Bar (Before/After Split-Wipe) ---
  const polishBar = document.createElement("div");
  polishBar.className = "fme-lab-bar hidden";
  const polishSel = document.createElement("select");
  polishSel.className = "fme-select";
  polishSel.style.cssText = "flex:0 0 auto;width:165px;";
  [
    { val: "smooth_edges", label: "Smooth Edges" },
    { val: "guided_snap", label: "Guided Snap (RGB)" },
    { val: "guided_thin_snap", label: "Beads / Thin (LAB)" },
    { val: "birefnet_fine_edges", label: "BiRefNet Fine Edges" },
    { val: "grabcut_snap", label: "GrabCut Snap" },
    { val: "none", label: "Raw (Cleanup Only)" },
  ].forEach((o) => {
    const opt = document.createElement("option");
    opt.value = o.val; opt.textContent = o.label;
    polishSel.appendChild(opt);
  });
  polishSel.value = polishEdgeRefine;
  polishSel.onchange = () => { polishEdgeRefine = polishSel.value; runPolishPreview(); };

  const btnPolishRefresh = document.createElement("button");
  btnPolishRefresh.className = "fme-m-btn"; btnPolishRefresh.textContent = "↻ Refresh";
  btnPolishRefresh.onclick = () => runPolishPreview();

  const lWipe = makeLabRange(
    "Split Wipe", 0, 100, 1, () => Math.round(polishWipeX * 100), (v) => { polishWipeX = v / 100; scheduleRender(); }, (v) => `${Math.round(v)}%`,
    "Left = Raw Painted Mask · Right = Server Edge-Polished Mask"
  );
  lWipe.sync();

  const btnPolishApply = document.createElement("button");
  btnPolishApply.className = "fme-m-btn save";
  btnPolishApply.textContent = "✓ Apply to Canvas";
  btnPolishApply.title = "Bake the edge-polished result directly onto your current mask canvas.";
  btnPolishApply.onclick = () => {
    if (!polishHasResult) return;
    maskCtx.clearRect(0, 0, imgW, imgH);
    maskCtx.drawImage(polishCanvas, 0, 0, imgW, imgH);
    invalidateActiveTint();
    pushUndo();
    polishActive = false;
    btnPolish.classList.remove("active");
    polishBar.classList.add("hidden");
    setAiStatus(`Applied ${polishEdgeRefine} to F${curFrame}`, "ok");
    scheduleRender();
  };

  const btnPolishClose = document.createElement("button");
  btnPolishClose.className = "fme-m-btn"; btnPolishClose.textContent = "✕ Close";
  btnPolishClose.onclick = () => {
    polishActive = false;
    btnPolish.classList.remove("active");
    polishBar.classList.add("hidden");
    renderViewport();
  };
  const polishHint = document.createElement("span");
  polishHint.className = "fme-lab-hint";
  polishHint.textContent = "◀ Left: Raw Mask  |  Right: Polished Mask ▶ (drag divider or slider)";
  polishBar.append(polishSel, btnPolishRefresh, lWipe.el, btnPolishApply, btnPolishClose, polishHint);

  body.append(toolBar, stage, side);
  overlay.append(topBar, aiBar, detectBar, samBar, polishBar, labBar, body, objBar, kfBar);
  document.body.appendChild(overlay);

  function selectTool(id) {
    if (st.tool === "poly" && id !== "poly" && polyPts.length) {
      polyPts = [];
      polyBar.classList.add("hidden");
    }
    if (st.tool === "sampick" && id !== "sampick" && (samPosPins.length || samNegPins.length)) {
      clearSamMultiPins(false);
    }
    st.tool = id;
    Object.entries(toolBtns).forEach(([k, b]) => b.classList.toggle("active", k === id));
    stage.style.cursor = id === "hand" ? "grab" : "crosshair";
    syncLabBar();
    syncSamBar();
    resizeViewCanvas();
    scheduleRender();
  }

  function syncSideUI() {
    bRound.classList.toggle("active", st.shape === "round");
    bSquare.classList.toggle("active", st.shape === "square");
    bAdd.classList.toggle("active", st.opMode === "add");
    bSub.classList.toggle("active", st.opMode === "sub");
    rThick.sync(); rHard.sync(); rOpac.sync(); rStep.sync(); rMaskOp.sync();
    swBtns.forEach(({ rgb, b }) => b.classList.toggle("active", rgb[0] === st.overlayColor[0] && rgb[1] === st.overlayColor[1]));
    viewBtns.forEach(({ id, b }) => b.classList.toggle("active", st.viewMode === id));
    syncEyeBtn();
  }

  // Coordinate conversions
  function resizeViewCanvas() {
    const r = stage.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const wantW = Math.max(1, Math.round(r.width * dpr));
    const wantH = Math.max(1, Math.round(r.height * dpr));
    if (viewCanvas.width !== wantW || viewCanvas.height !== wantH) {
      viewCanvas.width = wantW;
      viewCanvas.height = wantH;
    }
    viewCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function centerImage() {
    const r = stage.getBoundingClientRect();
    st.panX = (r.width - imgW * st.zoom) * 0.5;
    st.panY = (r.height - imgH * st.zoom) * 0.5;
  }

  function fitToStage() {
    resizeViewCanvas();
    const r = stage.getBoundingClientRect();
    const pad = 28;
    const zx = (r.width - pad * 2) / Math.max(1, imgW);
    const zy = (r.height - pad * 2) / Math.max(1, imgH);
    st.zoom = clamp(Math.min(zx, zy), 0.08, 16.0);
    centerImage();
    renderViewport();
  }

  function screenToImg(clientX, clientY) {
    const r = viewCanvas.getBoundingClientRect();
    const sx = clientX - r.left;
    const sy = clientY - r.top;
    return {
      sx, sy,
      x: (sx - st.panX) / st.zoom,
      y: (sy - st.panY) / st.zoom,
    };
  }

  // Paint stamping (sub-stepped for silky precision + dirty-rect tint update <0.1ms!)
  function stampAt(x, y, isErase, deferTint = false) {
    const rad = Math.max(0.5, st.thickness * 0.5);
    const col = isErase ? 0 : 255;
    maskCtx.save();
    maskCtx.globalAlpha = st.opacity;
    if (st.shape === "square") {
      maskCtx.fillStyle = `rgb(${col},${col},${col})`;
      maskCtx.fillRect(x - rad, y - rad, st.thickness, st.thickness);
    } else if (st.hardness >= 0.98 || rad <= 1.5) {
      maskCtx.fillStyle = `rgb(${col},${col},${col})`;
      maskCtx.beginPath();
      maskCtx.arc(x, y, rad, 0, Math.PI * 2);
      maskCtx.fill();
    } else {
      const inner = rad * clamp(st.hardness, 0.05, 0.99);
      const grad = maskCtx.createRadialGradient(x, y, inner, x, y, rad);
      grad.addColorStop(0, `rgba(${col},${col},${col},1)`);
      grad.addColorStop(1, `rgba(${col},${col},${col},0)`);
      maskCtx.fillStyle = grad;
      maskCtx.beginPath();
      maskCtx.arc(x, y, rad, 0, Math.PI * 2);
      maskCtx.fill();
    }
    maskCtx.restore();
    if (!deferTint) {
      updateActiveTintRect(x - rad - 2, y - rad - 2, rad * 2 + 4, rad * 2 + 4, isErase);
    }
  }

  function strokeSegment(p0, p1, isErase) {
    const dx = p1.x - p0.x;
    const dy = p1.y - p0.y;
    const dist = Math.hypot(dx, dy);
    const rad = Math.max(0.5, st.thickness * 0.5);
    const stepPx = Math.max(0.75, st.thickness * (st.stepPct / 100.0));
    const steps = Math.max(1, Math.ceil(dist / stepPx));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      stampAt(p0.x + dx * t, p0.y + dy * t, isErase, true);
    }
    const minX = Math.min(p0.x, p1.x) - rad - 2;
    const minY = Math.min(p0.y, p1.y) - rad - 2;
    const maxX = Math.max(p0.x, p1.x) + rad + 2;
    const maxY = Math.max(p0.y, p1.y) + rad + 2;
    updateActiveTintRect(minX, minY, maxX - minX, maxY - minY, isErase);
  }

  function commitPolygon(modeOverride = null) {
    if (polyPts.length < 3) {
      polyPts = [];
      polyBar.classList.add("hidden");
      scheduleRender();
      return;
    }
    promoteTrackedToKeyframe();
    const m = modeOverride || st.opMode;
    maskCtx.save();
    maskCtx.globalAlpha = st.opacity;
    maskCtx.fillStyle = m === "sub" ? "#000000" : "#ffffff";
    maskCtx.beginPath();
    maskCtx.moveTo(polyPts[0].x, polyPts[0].y);
    for (let i = 1; i < polyPts.length; i++) maskCtx.lineTo(polyPts[i].x, polyPts[i].y);
    maskCtx.closePath();
    maskCtx.fill();
    maskCtx.restore();
    polyPts = [];
    polyBar.classList.add("hidden");
    invalidateActiveTint();
    pushUndo();
    scheduleRender();
  }

  function commitLasso() {
    if (lassoPts.length < 3) { lassoPts = []; scheduleRender(); return; }
    promoteTrackedToKeyframe();
    maskCtx.save();
    maskCtx.globalAlpha = st.opacity;
    maskCtx.fillStyle = st.opMode === "sub" ? "#000000" : "#ffffff";
    maskCtx.beginPath();
    maskCtx.moveTo(lassoPts[0].x, lassoPts[0].y);
    for (let i = 1; i < lassoPts.length; i++) maskCtx.lineTo(lassoPts[i].x, lassoPts[i].y);
    maskCtx.closePath();
    maskCtx.fill();
    maskCtx.restore();
    lassoPts = [];
    invalidateActiveTint();
    pushUndo();
    scheduleRender();
  }

  function floodFillAt(ix, iy) {
    const sx = Math.floor(ix);
    const sy = Math.floor(iy);
    if (sx < 0 || sy < 0 || sx >= imgW || sy >= imgH) return;
    promoteTrackedToKeyframe();
    const id = maskCtx.getImageData(0, 0, imgW, imgH);
    const d = id.data;
    const startVal = d[(sy * imgW + sx) * 4] >= 128 ? 255 : 0;
    const targetVal = st.opMode === "sub" ? 0 : 255;
    if (startVal === targetVal) return;

    const visited = new Uint8Array(imgW * imgH);
    const stack = new Int32Array(imgW * imgH);
    let sp = 0;
    stack[sp++] = sy * imgW + sx;
    visited[sy * imgW + sx] = 1;

    while (sp > 0) {
      const idx = stack[--sp];
      const off = idx * 4;
      d[off] = d[off + 1] = d[off + 2] = targetVal;
      d[off + 3] = 255;
      const x = idx % imgW;
      const y = (idx - x) / imgW;
      const nbrs = [];
      if (x > 0) nbrs.push(idx - 1);
      if (x + 1 < imgW) nbrs.push(idx + 1);
      if (y > 0) nbrs.push(idx - imgW);
      if (y + 1 < imgH) nbrs.push(idx + imgW);
      for (let k = 0; k < nbrs.length; k++) {
        const n = nbrs[k];
        if (visited[n]) continue;
        const nv = d[n * 4] >= 128 ? 255 : 0;
        if (nv === startVal) {
          visited[n] = 1;
          stack[sp++] = n;
        }
      }
    }
    maskCtx.putImageData(id, 0, 0);
    invalidateActiveTint();
    pushUndo();
    scheduleRender();
  }

  // Smart Color Brush (C) & LAB Color Wand (W) execution helpers
  let activeStrokeSwatches = [];

  function stampSmartColorAt(cx, cy, isErase) {
    if (!activeStrokeSwatches.length || !ensureLabCache()) return;
    const rad = Math.max(1, Math.ceil(st.thickness * 0.5));
    const r2 = rad * rad;
    const wL2 = st.labLumaW * st.labLumaW;
    const tol = st.labTol;
    const falloff = Math.max(0, st.labFalloff);
    const outerTol = tol + falloff;
    const outerTol2 = outerTol * outerTol;

    const x0 = Math.max(0, Math.floor(cx - rad));
    const x1 = Math.min(imgW - 1, Math.ceil(cx + rad));
    const y0 = Math.max(0, Math.floor(cy - rad));
    const y1 = Math.min(imgH - 1, Math.ceil(cy + rad));
    const bw = x1 - x0 + 1;
    const bh = y1 - y0 + 1;
    if (bw <= 0 || bh <= 0) return;

    const imgData = maskCtx.getImageData(x0, y0, bw, bh);
    const d = imgData.data;
    const opacityScale = st.opacity;

    for (let y = y0; y <= y1; y++) {
      const dy = y - cy;
      const dy2 = dy * dy;
      const rowOff = (y - y0) * bw;
      for (let x = x0; x <= x1; x++) {
        const dx = x - cx;
        if (dx * dx + dy2 > r2) continue;

        const q = (y * imgW + x) * 3;
        const d2 = minLabDistanceSq(cachedLab[q], cachedLab[q + 1], cachedLab[q + 2], activeStrokeSwatches, wL2);
        if (d2 > outerTol2) continue;

        let strength = 255;
        if (falloff > 0) {
          const dist = Math.sqrt(d2);
          if (dist > tol) {
            strength = Math.round(255 * (1.0 - (dist - tol) / falloff));
          }
        }
        strength = Math.round(strength * opacityScale);
        if (strength <= 0) continue;

        const off = (rowOff + (x - x0)) * 4;
        const cur = d[off];
        const next = isErase ? Math.max(0, cur - strength) : Math.max(cur, strength);
        d[off] = d[off + 1] = d[off + 2] = next;
        d[off + 3] = 255;
      }
    }
    maskCtx.putImageData(imgData, x0, y0);
    updateActiveTintRect(x0, y0, bw, bh, isErase);
  }

  function strokeSmartSegment(p0, p1, isErase) {
    const dx = p1.x - p0.x;
    const dy = p1.y - p0.y;
    const dist = Math.hypot(dx, dy);
    const stepPx = Math.max(1.5, st.thickness * Math.max(0.12, st.stepPct / 100.0));
    const steps = Math.max(1, Math.ceil(dist / stepPx));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      stampSmartColorAt(p0.x + dx * t, p0.y + dy * t, isErase);
    }
  }

  function runLabColorWand(ix, iy, addSwatch, isErase) {
    const sx = Math.floor(ix);
    const sy = Math.floor(iy);
    if (sx < 0 || sy < 0 || sx >= imgW || sy >= imgH) return;
    if (!ensureLabCache()) return;
    promoteTrackedToKeyframe();

    const sampled = sampleMedianLabAndRgb(cachedLab, cachedSrcRgba, imgW, imgH, sx, sy, 1);
    if (!sampled) return;

    if (addSwatch) {
      if (st.labSwatches.length >= 6) st.labSwatches.shift();
      st.labSwatches.push(sampled);
    } else if (!st.labSwatches.length) {
      // One-shot click without locked swatches uses just this click's sample
    }
    const swatches = st.labSwatches.length ? st.labSwatches : [sampled];
    syncLabBar();

    const wL2 = st.labLumaW * st.labLumaW;
    const tol = st.labTol;
    const falloff = Math.max(0, st.labFalloff);
    const outerTol = tol + falloff;
    const outerTol2 = outerTol * outerTol;

    const id = maskCtx.getImageData(0, 0, imgW, imgH);
    const d = id.data;

    if (st.labContiguous) {
      const visited = new Uint8Array(imgW * imgH);
      const stack = new Int32Array(imgW * imgH);
      let sp = 0;
      const startIdx = sy * imgW + sx;
      stack[sp++] = startIdx;
      visited[startIdx] = 1;

      while (sp > 0) {
        const idx = stack[--sp];
        const q = idx * 3;
        const d2 = minLabDistanceSq(cachedLab[q], cachedLab[q + 1], cachedLab[q + 2], swatches, wL2);
        if (d2 > outerTol2) continue;

        let strength = 255;
        if (falloff > 0) {
          const dist = Math.sqrt(d2);
          if (dist > tol) strength = Math.round(255 * (1.0 - (dist - tol) / falloff));
        }
        const off = idx * 4;
        const cur = d[off];
        const next = isErase ? Math.max(0, cur - strength) : Math.max(cur, strength);
        d[off] = d[off + 1] = d[off + 2] = next;
        d[off + 3] = 255;

        const x = idx % imgW;
        const y = (idx - x) / imgW;
        if (x > 0 && !visited[idx - 1]) { visited[idx - 1] = 1; stack[sp++] = idx - 1; }
        if (x + 1 < imgW && !visited[idx + 1]) { visited[idx + 1] = 1; stack[sp++] = idx + 1; }
        if (y > 0 && !visited[idx - imgW]) { visited[idx - imgW] = 1; stack[sp++] = idx - imgW; }
        if (y + 1 < imgH && !visited[idx + imgW]) { visited[idx + imgW] = 1; stack[sp++] = idx + imgW; }
      }
    } else {
      // Non-contiguous: select matching color inside a generous circular ROI (2x brush thickness, min 180px)
      const roiR = Math.max(180, st.thickness * 2.5);
      const roiR2 = roiR * roiR;
      const x0 = Math.max(0, Math.floor(sx - roiR));
      const x1 = Math.min(imgW - 1, Math.ceil(sx + roiR));
      const y0 = Math.max(0, Math.floor(sy - roiR));
      const y1 = Math.min(imgH - 1, Math.ceil(sy + roiR));
      for (let y = y0; y <= y1; y++) {
        const dy = y - sy;
        const dy2 = dy * dy;
        for (let x = x0; x <= x1; x++) {
          const dx = x - sx;
          if (dx * dx + dy2 > roiR2) continue;
          const idx = y * imgW + x;
          const q = idx * 3;
          const d2 = minLabDistanceSq(cachedLab[q], cachedLab[q + 1], cachedLab[q + 2], swatches, wL2);
          if (d2 > outerTol2) continue;
          let strength = 255;
          if (falloff > 0) {
            const dist = Math.sqrt(d2);
            if (dist > tol) strength = Math.round(255 * (1.0 - (dist - tol) / falloff));
          }
          const off = idx * 4;
          const cur = d[off];
          const next = isErase ? Math.max(0, cur - strength) : Math.max(cur, strength);
          d[off] = d[off + 1] = d[off + 2] = next;
          d[off + 3] = 255;
        }
      }
    }

    maskCtx.putImageData(id, 0, 0);
    invalidateActiveTint();
    pushUndo();
    scheduleRender();
  }

  // Render full viewport (Zero-Lag Cached GPU Compositor — 0 getImageData during hover/pan/zoom/wipe!)
  function renderViewport() {
    const r = stage.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const wantW = Math.max(1, Math.round(r.width * dpr));
    const wantH = Math.max(1, Math.round(r.height * dpr));
    if (viewCanvas.width !== wantW || viewCanvas.height !== wantH) {
      viewCanvas.width = wantW;
      viewCanvas.height = wantH;
      viewCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    viewCtx.clearRect(0, 0, r.width, r.height);
    viewCtx.fillStyle = "#080c0e";
    viewCtx.fillRect(0, 0, r.width, r.height);

    if (!imgObj) return;

    ensureActiveTint();
    ensureOtherTint();

    const showTrackedNow = Boolean(
      curVideoMode === "sam3_track_video" &&
      trackedViewActive && trackedOverlayImg && !activeHasPx && activeLayer === "include" && !emptyFramesSet.has(curFrame)
    );

    // Stage badge indicator (DOM-diffed so mousemove never triggers style/layout recalc!)
    let bCls = "fme-stage-badge";
    let bTxt = "";
    if (nameClickMode) {
      bCls = "fme-stage-badge detect";
      bTxt = "🏷 NAME CLICK MODE — Click any object/bead/patch to discover its exact SAM 3 label · Esc to cancel";
    } else if (polishActive && polishHasResult) {
      bCls = "fme-stage-badge polish";
      bTxt = `✨ POLISH SPLIT (${polishEdgeRefine}) — Left: Raw · Right: Polished`;
    } else if (curVideoMode === "sam3_track_video" && emptyFramesSet.has(curFrame)) {
      bCls = "fme-stage-badge empty";
      bTxt = `⛔ EMPTY STOP BARRIER (F${curFrame}) — Positive tracking halts cleanly here`;
    } else if (showTrackedNow) {
      bCls = "fme-stage-badge tracked";
      bTxt = `● LIVE TRACKED (F${curFrame}) — Paint or SAM-Pick anywhere to fix & promote to keyframe`;
    }
    const bKey = `${bCls}|${bTxt}`;
    if (bKey !== lastBadgeKey) {
      lastBadgeKey = bKey;
      stageBadge.className = bCls;
      stageBadge.textContent = bTxt;
    }

    viewCtx.save();
    viewCtx.translate(st.panX, st.panY);
    viewCtx.scale(st.zoom, st.zoom);
    viewCtx.imageSmoothingEnabled = st.zoom < 3.0;

    if (st.viewMode === "bw" && !st.altPeek) {
      if (showTrackedNow && trackedGrayImg) {
        viewCtx.drawImage(trackedGrayImg, 0, 0, imgW, imgH);
      } else if (polishActive && polishHasResult) {
        const splitPx = Math.round(imgW * polishWipeX);
        viewCtx.drawImage(maskCanvas, 0, 0);
        viewCtx.save();
        viewCtx.beginPath();
        viewCtx.rect(splitPx, 0, imgW - splitPx, imgH);
        viewCtx.clip();
        viewCtx.drawImage(polishCanvas, 0, 0, imgW, imgH);
        viewCtx.restore();
      } else {
        viewCtx.drawImage(maskCanvas, 0, 0);
      }
    } else {
      viewCtx.drawImage(imgObj, 0, 0, imgW, imgH);
      if (!st.altPeek && maskCanvas.width === imgW && maskCanvas.height === imgH) {
        // Cached inactive companion layer (zero per-frame pixel loop!)
        if (otherHasPx && st.viewMode !== "cutout") {
          viewCtx.drawImage(otherTintCanvas, 0, 0);
        }

        if (showTrackedNow) {
          if (st.viewMode === "cutout" && trackedGrayImg) {
            ensureTrackedCutout();
            viewCtx.drawImage(trackedCutoutCanvas, 0, 0);
          } else {
            viewCtx.drawImage(trackedOverlayImg, 0, 0, imgW, imgH);
          }
        } else if (polishActive && polishHasResult) {
          ensurePolishTint();
          const splitPx = Math.round(imgW * polishWipeX);
          viewCtx.save();
          viewCtx.beginPath();
          viewCtx.rect(0, 0, splitPx, imgH);
          viewCtx.clip();
          if (activeHasPx || st.viewMode === "cutout") viewCtx.drawImage(activeTintCanvas, 0, 0);
          viewCtx.restore();

          viewCtx.save();
          viewCtx.beginPath();
          viewCtx.rect(splitPx, 0, imgW - splitPx, imgH);
          viewCtx.clip();
          viewCtx.drawImage(polishTintCanvas, 0, 0);
          viewCtx.restore();
        } else if (activeHasPx || st.viewMode === "cutout") {
          viewCtx.drawImage(activeTintCanvas, 0, 0);
        }

        // Cached Multi-Point SAM Candidate overlay
        if (samCandHasMask && samCandCanvas.width === imgW && samCandCanvas.height === imgH) {
          ensureSamCandTint();
          viewCtx.drawImage(samCandTintCanvas, 0, 0);
        }
      }
    }

    // Polish Split-Wipe Divider Line
    if (polishActive && polishHasResult) {
      const sx = imgW * polishWipeX;
      viewCtx.strokeStyle = "#a78bfa";
      viewCtx.lineWidth = 2.2 / st.zoom;
      viewCtx.beginPath();
      viewCtx.moveTo(sx, 0);
      viewCtx.lineTo(sx, imgH);
      viewCtx.stroke();
      const handleY = imgH * 0.5;
      viewCtx.fillStyle = "#0e1522";
      viewCtx.strokeStyle = "#c4b5fd";
      viewCtx.lineWidth = 1.6 / st.zoom;
      viewCtx.beginPath();
      viewCtx.arc(sx, handleY, 10 / st.zoom, 0, Math.PI * 2);
      viewCtx.fill();
      viewCtx.stroke();
    }

    // Crisp pixel grid at >= 800% zoom for surgical roto
    if (st.zoom >= 8.0) {
      viewCtx.strokeStyle = "rgba(255,255,255,0.12)";
      viewCtx.lineWidth = 1 / st.zoom;
      const x0 = Math.max(0, Math.floor(-st.panX / st.zoom));
      const y0 = Math.max(0, Math.floor(-st.panY / st.zoom));
      const x1 = Math.min(imgW, Math.ceil((r.width - st.panX) / st.zoom));
      const y1 = Math.min(imgH, Math.ceil((r.height - st.panY) / st.zoom));
      viewCtx.beginPath();
      for (let x = x0; x <= x1; x++) { viewCtx.moveTo(x, y0); viewCtx.lineTo(x, y1); }
      for (let y = y0; y <= y1; y++) { viewCtx.moveTo(x0, y); viewCtx.lineTo(x1, y); }
      viewCtx.stroke();
    }

    // Draw active Multi-Point SAM Pick pins (+ green / - red)
    if (samPosPins.length || samNegPins.length) {
      const pinR = 6.5 / st.zoom;
      const drawPin = (pt, col, sym) => {
        viewCtx.fillStyle = col;
        viewCtx.strokeStyle = "#071014";
        viewCtx.lineWidth = 1.8 / st.zoom;
        viewCtx.beginPath();
        viewCtx.arc(pt.x, pt.y, pinR, 0, Math.PI * 2);
        viewCtx.fill();
        viewCtx.stroke();
        viewCtx.fillStyle = "#071014";
        viewCtx.font = `800 ${Math.max(8, 10 / st.zoom)}px Inter, sans-serif`;
        viewCtx.textAlign = "center";
        viewCtx.textBaseline = "middle";
        viewCtx.fillText(sym, pt.x, pt.y + 0.5 / st.zoom);
      };
      samPosPins.forEach((pt) => drawPin(pt, "#4ade80", "+"));
      samNegPins.forEach((pt) => drawPin(pt, "#f87171", "−"));
      viewCtx.textAlign = "start";
      viewCtx.textBaseline = "alphabetic";
    }

    // Draw active Polygon Roto overlay
    if (polyPts.length > 0) {
      viewCtx.strokeStyle = st.opMode === "sub" ? "#f87171" : "#5eead4";
      viewCtx.lineWidth = 1.6 / st.zoom;
      viewCtx.beginPath();
      viewCtx.moveTo(polyPts[0].x, polyPts[0].y);
      for (let i = 1; i < polyPts.length; i++) viewCtx.lineTo(polyPts[i].x, polyPts[i].y);
      if (st.hoverImgX >= 0) viewCtx.lineTo(st.hoverImgX, st.hoverImgY);
      viewCtx.stroke();

      polyPts.forEach((pt, idx) => {
        viewCtx.fillStyle = idx === 0 ? "#fde047" : "#5eead4";
        viewCtx.beginPath();
        viewCtx.arc(pt.x, pt.y, (idx === 0 ? 5.5 : 3.5) / st.zoom, 0, Math.PI * 2);
        viewCtx.fill();
      });
    }

    // Draw active Freehand Lasso overlay
    if (lassoPts.length > 1) {
      viewCtx.strokeStyle = st.opMode === "sub" ? "#f87171" : "#5eead4";
      viewCtx.lineWidth = 1.6 / st.zoom;
      viewCtx.setLineDash([4 / st.zoom, 3 / st.zoom]);
      viewCtx.beginPath();
      viewCtx.moveTo(lassoPts[0].x, lassoPts[0].y);
      for (let i = 1; i < lassoPts.length; i++) viewCtx.lineTo(lassoPts[i].x, lassoPts[i].y);
      viewCtx.stroke();
      viewCtx.setLineDash([]);
    }

    // Draw active SAM 3 Pick drag stroke preview
    if (samStrokePts.length > 0) {
      viewCtx.strokeStyle = samStrokeSub ? "#f87171" : "#4ade80";
      viewCtx.fillStyle = samStrokeSub ? "#f87171" : "#4ade80";
      viewCtx.lineWidth = 3.0 / st.zoom;
      viewCtx.lineCap = "round";
      viewCtx.lineJoin = "round";
      if (samStrokePts.length > 1) {
        viewCtx.beginPath();
        viewCtx.moveTo(samStrokePts[0].x, samStrokePts[0].y);
        for (let i = 1; i < samStrokePts.length; i++) viewCtx.lineTo(samStrokePts[i].x, samStrokePts[i].y);
        viewCtx.stroke();
      } else {
        viewCtx.beginPath();
        viewCtx.arc(samStrokePts[0].x, samStrokePts[0].y, 5 / st.zoom, 0, Math.PI * 2);
        viewCtx.fill();
      }
    }

    viewCtx.restore();

    // Draw SAM-Verified Floating Object Boxes & Crisp Screen-Space Label Pills
    detectPillHitRects = [];
    if (detectShowOverlay && detectItems.length > 0 && imgObj) {
      viewCtx.save();
      const placedRects = [];
      // Draw larger/parent boxes first, smaller specific props last so small pills render on top
      const drawOrder = detectItems
        .slice()
        .sort((a, b) => (b.area_frac || 0) - (a.area_frac || 0));

      drawOrder.forEach((it) => {
        const iid = Number(it.id);
        const col = ID_PALETTE_HEX[iid % ID_PALETTE_HEX.length];
        const isHi = iid === detectHoverId || iid === detectSelectedId;
        const [bx0, by0, bx1, by1] = it.bbox || [0, 0, 0, 0];
        const sx0 = st.panX + bx0 * st.zoom;
        const sy0 = st.panY + by0 * st.zoom;
        const sw = Math.max(4, (bx1 - bx0) * st.zoom);
        const sh = Math.max(4, (by1 - by0) * st.zoom);

        // Bounding box outline
        viewCtx.strokeStyle = col;
        viewCtx.lineWidth = isHi ? 2.2 : 1.25;
        viewCtx.globalAlpha = isHi ? 0.96 : 0.62;
        if (!isHi) viewCtx.setLineDash([5, 4]);
        else viewCtx.setLineDash([]);
        viewCtx.strokeRect(sx0, sy0, sw, sh);
        if (isHi) {
          viewCtx.fillStyle = col;
          viewCtx.globalAlpha = 0.12;
          viewCtx.fillRect(sx0, sy0, sw, sh);
        }
        viewCtx.setLineDash([]);
        viewCtx.globalAlpha = 1.0;

        // Floating pill directly above the object anchor
        const [ax, ay] = it.anchor || [(bx0 + bx1) * 0.5, by0];
        const labelTxt = `${it.label} ${Math.round((it.score || 0) * 100)}%`;
        viewCtx.font = isHi ? "700 11.5px Inter, sans-serif" : "600 11px Inter, sans-serif";
        const tw = viewCtx.measureText(labelTxt).width;
        const pw = Math.ceil(tw + 20);
        const ph = 20;
        let px = clamp(Math.round(st.panX + ax * st.zoom - pw * 0.5), 8, Math.max(8, r.width - pw - 8));
        let py = clamp(Math.round(st.panY + ay * st.zoom - ph - 6), 28, Math.max(28, r.height - ph - 8));

        // Anti-overlap nudge so nearby pills remain cleanly readable & clickable
        for (let tries = 0; tries < 6; tries++) {
          const hit = placedRects.some(
            (pr) => px < pr.x + pr.w + 4 && px + pw + 4 > pr.x && py < pr.y + pr.h + 3 && py + ph + 3 > pr.y
          );
          if (!hit) break;
          py = py - (ph + 4) >= 28 ? py - (ph + 4) : py + (ph + 4);
        }
        placedRects.push({ x: px, y: py, w: pw, h: ph });
        detectPillHitRects.push({ id: iid, x: px, y: py, w: pw, h: ph });

        // Pill background + colored accent dot + text
        viewCtx.fillStyle = isHi ? "rgba(10, 26, 36, 0.96)" : "rgba(8, 16, 22, 0.88)";
        viewCtx.strokeStyle = col;
        viewCtx.lineWidth = isHi ? 1.8 : 1.15;
        viewCtx.beginPath();
        viewCtx.roundRect(px, py, pw, ph, 5);
        viewCtx.fill();
        viewCtx.stroke();

        viewCtx.fillStyle = col;
        viewCtx.beginPath();
        viewCtx.arc(px + 8, py + ph * 0.5, 3.2, 0, Math.PI * 2);
        viewCtx.fill();

        viewCtx.fillStyle = isHi ? "#ffffff" : "#e6f5fa";
        viewCtx.textAlign = "left";
        viewCtx.textBaseline = "middle";
        viewCtx.fillText(labelTxt, px + 15, py + ph * 0.5 + 0.5);
      });

      viewCtx.textAlign = "start";
      viewCtx.textBaseline = "alphabetic";
      viewCtx.restore();
    }

    // Draw live Brush / Eraser / Smart Color Brush cursor ring (+ Alt+RMB size/softness HUD)
    const showBrushRing =
      isBrushAdjust ||
      (st.cursorX >= 0 && (st.tool === "brush" || st.tool === "eraser" || st.tool === "smartbrush") && !st.spaceDown);
    if (showBrushRing) {
      const cx = isBrushAdjust && brushAdjStart ? brushAdjStart.anchorX : st.cursorX;
      const cy = isBrushAdjust && brushAdjStart ? brushAdjStart.anchorY : st.cursorY;
      const radScreen = Math.max(2, (st.thickness * 0.5) * st.zoom);
      viewCtx.save();
      if (st.tool === "smartbrush") {
        const smartSub = st.opMode === "sub" || st.altHeld;
        viewCtx.strokeStyle = smartSub ? "#f87171" : "#38bdf8";
        viewCtx.setLineDash([4, 3]);
      } else {
        viewCtx.strokeStyle = st.tool === "eraser" ? "#fb923c" : "#5eead4";
      }
      viewCtx.lineWidth = isBrushAdjust ? 1.8 : 1.4;
      if (st.shape === "square" && st.tool !== "smartbrush") {
        viewCtx.strokeRect(cx - radScreen, cy - radScreen, radScreen * 2, radScreen * 2);
      } else {
        viewCtx.beginPath();
        viewCtx.arc(cx, cy, radScreen, 0, Math.PI * 2);
        viewCtx.stroke();
        // Inner dashed solid-core ring when brush is soft or during Alt+RMB adjust
        if ((isBrushAdjust || st.hardness < 0.96) && st.tool !== "smartbrush") {
          const coreR = Math.max(1, radScreen * clamp(st.hardness, 0.05, 1.0));
          viewCtx.beginPath();
          viewCtx.setLineDash([3, 3]);
          viewCtx.strokeStyle = "rgba(255,255,255,0.75)";
          viewCtx.lineWidth = 1.1;
          viewCtx.arc(cx, cy, coreR, 0, Math.PI * 2);
          viewCtx.stroke();
        }
      }
      viewCtx.setLineDash([]);
      if (isBrushAdjust) {
        const pill = `Size ${Math.round(st.thickness)}px · Hard ${Math.round(st.hardness * 100)}%`;
        viewCtx.font = "600 11px Inter, sans-serif";
        const tw = viewCtx.measureText(pill).width + 14;
        const bx = cx + radScreen + 10;
        const by = cy - 12;
        viewCtx.fillStyle = "rgba(10, 18, 22, 0.92)";
        viewCtx.strokeStyle = "#2dd4bf";
        viewCtx.lineWidth = 1;
        viewCtx.beginPath();
        viewCtx.roundRect(bx, by, tw, 22, 5);
        viewCtx.fill();
        viewCtx.stroke();
        viewCtx.fillStyle = "#ecfeff";
        viewCtx.fillText(pill, bx + 7, by + 15);
      }
      viewCtx.restore();
    }

    const hx = st.hoverImgX >= 0 ? Math.round(st.hoverImgX) : "-";
    const hy = st.hoverImgY >= 0 ? Math.round(st.hoverImgY) : "-";
    const layerTag = activeLayer === "exclude" ? "EXC (−)" : "INC (+)";
    const hudStr = `${Math.round(st.zoom * 100)}%  |  ${imgW}×${imgH}  |  X:${hx} Y:${hy}  |  F${curFrame}  |  ${layerTag}`;
    if (hudStr !== lastHudText) {
      lastHudText = hudStr;
      hud.textContent = hudStr;
    }
  }

  // Pointer & Wheel interaction on Stage
  stage.addEventListener("contextmenu", (e) => e.preventDefault());

  stage.addEventListener("wheel", (e) => {
    e.preventDefault();
    const p = screenToImg(e.clientX, e.clientY);
    const factor = e.deltaY < 0 ? 1.18 : 1 / 1.18;
    const nextZoom = clamp(st.zoom * factor, 0.08, 16.0);
    st.panX = p.sx - p.x * nextZoom;
    st.panY = p.sy - p.y * nextZoom;
    st.zoom = nextZoom;
    scheduleRender();
  }, { passive: false });

  let strokeIsErase = false;

  stage.addEventListener("pointerdown", (e) => {
    const p = screenToImg(e.clientX, e.clientY);
    st.cursorX = p.sx; st.cursorY = p.sy;
    st.hoverImgX = p.x; st.hoverImgY = p.y;

    // Photoshop / AusBoss Alt + Right-Click Drag: live brush Size (X) & Hardness (Y)
    if (e.altKey && e.button === 2 && (st.tool === "brush" || st.tool === "eraser" || st.tool === "smartbrush")) {
      e.preventDefault();
      isBrushAdjust = true;
      st.altPeek = false;
      brushAdjStart = {
        sx: p.sx,
        sy: p.sy,
        anchorX: p.sx,
        anchorY: p.sy,
        thick: st.thickness,
        hard: st.hardness,
      };
      stage.setPointerCapture(e.pointerId);
      renderViewport();
      return;
    }

    // Polish split-wipe divider dragging
    if (polishActive && polishHasResult && e.button === 0) {
      const wipeScreenX = st.panX + imgW * polishWipeX * st.zoom;
      if (Math.abs(p.sx - wipeScreenX) <= 14) {
        isDraggingWipe = true;
        stage.setPointerCapture(e.pointerId);
        return;
      }
    }

    if (st.spaceDown || st.tool === "hand" || e.button === 1) {
      isPanning = true;
      panStart = { sx: p.sx, sy: p.sy, px: st.panX, py: st.panY };
      stage.setPointerCapture(e.pointerId);
      stage.style.cursor = "grabbing";
      return;
    }

    // One-shot Click-to-Name reverse SAM lookup mode
    if (nameClickMode && e.button === 0) {
      if (p.x >= 0 && p.y >= 0 && p.x < imgW && p.y < imgH) {
        runNameClickAt(p.x, p.y);
      }
      return;
    }

    // Direct click on a floating SAM-Verified object label pill on canvas
    if (detectShowOverlay && detectPillHitRects.length > 0 && (e.button === 0 || e.button === 2)) {
      for (let i = detectPillHitRects.length - 1; i >= 0; i--) {
        const pr = detectPillHitRects[i];
        if (p.sx >= pr.x && p.sx <= pr.x + pr.w && p.sy >= pr.y && p.sy <= pr.y + pr.h) {
          const item = detectItems.find((it) => Number(it.id) === pr.id);
          if (item) {
            if (e.button === 2 || e.altKey) {
              detectSelectedId = pr.id;
              inpFind.value = item.label;
              syncDetectBar();
              setAiStatus(`Copied exact SAM label "${item.label}" to Find box`, "ok");
              scheduleRender();
            } else {
              applyDetectedItemMask(item, e.shiftKey ? "sub" : null);
            }
            return;
          }
        }
      }
    }

    if (st.tool === "sampick") {
      if (e.button === 0 || e.button === 2) {
        if (st.aiBusy) return;
        if (samMultiMode) {
          const isNegPin = e.button === 2 || e.ctrlKey || e.metaKey;
          if (isNegPin) {
            samNegPins.push({ x: p.x, y: p.y });
            samPinHistory.push("neg");
          } else {
            samPosPins.push({ x: p.x, y: p.y });
            samPinHistory.push("pos");
          }
          syncSamBar();
          renderViewport();
          runSam3MultiPointRefresh();
          return;
        }
        isDrawing = true;
        samStrokeSub = st.opMode === "sub" || e.button === 2 || e.ctrlKey || e.metaKey;
        samStrokePts = [{ x: p.x, y: p.y }];
        stage.setPointerCapture(e.pointerId);
        renderViewport();
      }
      return;
    }

    if (st.tool === "poly") {
      if (e.button === 2 && polyPts.length) {
        polyPts.pop();
        if (!polyPts.length) polyBar.classList.add("hidden");
        renderViewport();
        return;
      }
      if (e.button !== 0) return;
      // Close polygon if clicking within 10 screen px of first vertex
      if (polyPts.length >= 3) {
        const d0 = Math.hypot((p.x - polyPts[0].x) * st.zoom, (p.y - polyPts[0].y) * st.zoom);
        if (d0 <= 10) {
          commitPolygon(e.shiftKey ? "sub" : st.opMode);
          return;
        }
      }
      polyPts.push({ x: p.x, y: p.y });
      polyBar.classList.remove("hidden");
      renderViewport();
      return;
    }

    if (st.tool === "bucket") {
      if (e.button === 0) floodFillAt(p.x, p.y);
      return;
    }

    if (st.tool === "wand") {
      if (e.button === 0 || e.button === 2) {
        const isErase = st.opMode === "sub" || e.button === 2 || e.altKey;
        runLabColorWand(p.x, p.y, e.shiftKey, isErase);
      }
      return;
    }

    if (st.tool === "smartbrush") {
      if (e.button === 0 && e.shiftKey) {
        // Shift+Click locks an additional LAB reference swatch (up to 6) without painting
        if (ensureLabCache()) {
          const sw = sampleMedianLabAndRgb(cachedLab, cachedSrcRgba, imgW, imgH, p.x, p.y, 1);
          if (sw) {
            if (st.labSwatches.length >= 6) st.labSwatches.shift();
            st.labSwatches.push(sw);
            syncLabBar();
          }
        }
        return;
      }
      if (e.button === 0 || e.button === 2) {
        if (!ensureLabCache()) return;
        const isErase = st.opMode === "sub" || e.button === 2 || e.altKey;
        if (st.labSwatches.length) {
          activeStrokeSwatches = st.labSwatches;
        } else if (st.labAutoSample) {
          const sw = sampleMedianLabAndRgb(cachedLab, cachedSrcRgba, imgW, imgH, p.x, p.y, 1);
          activeStrokeSwatches = sw ? [sw] : [];
        } else {
          activeStrokeSwatches = [];
        }
        if (!activeStrokeSwatches.length) return;
        promoteTrackedToKeyframe();
        isDrawing = true;
        strokeIsErase = isErase;
        lastImgPt = { x: p.x, y: p.y };
        stage.setPointerCapture(e.pointerId);
        stampSmartColorAt(p.x, p.y, strokeIsErase);
        renderViewport();
      }
      return;
    }

    if (st.tool === "lasso") {
      if (e.button !== 0) return;
      isDrawing = true;
      lassoPts = [{ x: p.x, y: p.y }];
      stage.setPointerCapture(e.pointerId);
      renderViewport();
      return;
    }

    // Brush or Eraser (right-click drag = instant quick erase!)
    if (e.button === 0 || e.button === 2) {
      promoteTrackedToKeyframe();
      isDrawing = true;
      strokeIsErase = st.tool === "eraser" || e.button === 2;
      lastImgPt = { x: p.x, y: p.y };
      stage.setPointerCapture(e.pointerId);
      stampAt(p.x, p.y, strokeIsErase);
      renderViewport();
    }
  });

  stage.addEventListener("pointermove", (e) => {
    const p = screenToImg(e.clientX, e.clientY);
    st.cursorX = p.sx; st.cursorY = p.sy;
    st.hoverImgX = p.x; st.hoverImgY = p.y;

    if (isDraggingWipe) {
      polishWipeX = clamp(p.x / Math.max(1, imgW), 0.0, 1.0);
      lWipe.sync();
      scheduleRender();
      return;
    }

    if (isBrushAdjust && brushAdjStart) {
      const dx = p.sx - brushAdjStart.sx;
      const dy = p.sy - brushAdjStart.sy;
      st.thickness = clamp(Math.round(brushAdjStart.thick + dx * 0.65), 1, 300);
      // Dragging up softens (lowers hardness), dragging down hardens
      st.hardness = clamp(Number((brushAdjStart.hard + dy * 0.0045).toFixed(2)), 0.05, 1.0);
      syncSideUI();
      scheduleRender();
      return;
    }

    if (isPanning && panStart) {
      st.panX = panStart.px + (p.sx - panStart.sx);
      st.panY = panStart.py + (p.sy - panStart.sy);
      scheduleRender();
      return;
    }
    if (isDrawing) {
      if (st.tool === "sampick") {
        const last = samStrokePts[samStrokePts.length - 1];
        if (!last || Math.hypot(p.x - last.x, p.y - last.y) >= 3) {
          samStrokePts.push({ x: p.x, y: p.y });
        }
      } else if (st.tool === "lasso") {
        lassoPts.push({ x: p.x, y: p.y });
      } else if (st.tool === "smartbrush" && lastImgPt) {
        strokeSmartSegment(lastImgPt, { x: p.x, y: p.y }, strokeIsErase);
        lastImgPt = { x: p.x, y: p.y };
      } else if (lastImgPt) {
        strokeSegment(lastImgPt, { x: p.x, y: p.y }, strokeIsErase);
        lastImgPt = { x: p.x, y: p.y };
      }
    } else if (detectShowOverlay && detectPillHitRects.length > 0 && !st.spaceDown && !nameClickMode) {
      let hitId = -1;
      for (let i = detectPillHitRects.length - 1; i >= 0; i--) {
        const pr = detectPillHitRects[i];
        if (p.sx >= pr.x && p.sx <= pr.x + pr.w && p.sy >= pr.y && p.sy <= pr.y + pr.h) {
          hitId = pr.id;
          break;
        }
      }
      if (hitId !== detectHoverId) {
        detectHoverId = hitId;
        stage.style.cursor = hitId >= 0 ? "pointer" : (st.tool === "hand" ? "grab" : "crosshair");
      }
    }
    scheduleRender();
  });

  const endPointer = (e) => {
    if (isDraggingWipe) {
      isDraggingWipe = false;
      try { stage.releasePointerCapture(e.pointerId); } catch {}
      renderViewport();
      return;
    }
    if (isBrushAdjust) {
      isBrushAdjust = false;
      brushAdjStart = null;
      try { stage.releasePointerCapture(e.pointerId); } catch {}
      renderViewport();
      return;
    }
    if (isPanning) {
      isPanning = false; panStart = null;
      stage.style.cursor = st.tool === "hand" ? "grab" : "crosshair";
      try { stage.releasePointerCapture(e.pointerId); } catch {}
      return;
    }
    if (isDrawing) {
      isDrawing = false;
      lastImgPt = null;
      try { stage.releasePointerCapture(e.pointerId); } catch {}
      if (st.tool === "sampick") {
        const pts = samStrokePts.slice();
        const isSub = samStrokeSub;
        samStrokePts = [];
        renderViewport();
        if (pts.length) {
          let arc = 0;
          for (let i = 1; i < pts.length; i++) {
            arc += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
          }
          const isStroke = pts.length >= 3 && arc >= 12;
          runSam3Pick(isStroke ? pts : [pts[0]], isSub, isStroke);
        }
      } else if (st.tool === "lasso") {
        commitLasso();
      } else {
        pushUndo();
      }
      renderViewport();
    }
  };
  stage.addEventListener("pointerup", endPointer);
  stage.addEventListener("pointercancel", endPointer);
  stage.addEventListener("pointerleave", () => {
    st.cursorX = -1; st.cursorY = -1;
    renderViewport();
  });

  // Keyboard shortcuts while modal is open
  const onKeyDown = (e) => {
    if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;
    e.stopPropagation();
    const k = e.key.toLowerCase();
    if (e.code === "Space") { e.preventDefault(); st.spaceDown = true; stage.style.cursor = "grab"; return; }
    if (e.key === "Alt") {
      st.altHeld = true;
      st.altPeek = st.tool !== "smartbrush" && !isBrushAdjust;
      renderViewport();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && k === "z" && !e.shiftKey) { e.preventDefault(); doUndo(); return; }
    if ((e.ctrlKey || e.metaKey) && (k === "y" || (k === "z" && e.shiftKey))) { e.preventDefault(); doRedo(); return; }
    if (k === "b") selectTool("brush");
    else if (k === "e") selectTool("eraser");
    else if (k === "s") selectTool("sampick");
    else if (k === "p") selectTool("poly");
    else if (k === "l") selectTool("lasso");
    else if (k === "g") selectTool("bucket");
    else if (k === "w") selectTool("wand");
    else if (k === "c") selectTool("smartbrush");
    else if (k === "h") selectTool("hand");
    else if (k === "v") {
      if (e.shiftKey) {
        st.viewMode = st.viewMode === "bw" ? "overlay" : "bw";
      } else {
        st.viewMode = st.viewMode === "overlay" || st.viewMode === "binary" ? "cutout" : "overlay";
      }
      syncSideUI();
      renderViewport();
    }
    else if (k === "i") btnInv.click();
    else if (k === "0") fitToStage();
    else if (k === "1") { st.zoom = 1.0; centerImage(); renderViewport(); }
    else if (e.key === "{" || (e.shiftKey && e.key === "[")) {
      st.hardness = clamp(Number((st.hardness - 0.10).toFixed(2)), 0.05, 1.0);
      syncSideUI(); renderViewport();
    }
    else if (e.key === "}" || (e.shiftKey && e.key === "]")) {
      st.hardness = clamp(Number((st.hardness + 0.10).toFixed(2)), 0.05, 1.0);
      syncSideUI(); renderViewport();
    }
    else if (e.key === "[") { st.thickness = clamp(st.thickness - (st.thickness > 20 ? 6 : 2), 1, 300); syncSideUI(); renderViewport(); }
    else if (e.key === "]") { st.thickness = clamp(st.thickness + (st.thickness >= 20 ? 6 : 2), 1, 300); syncSideUI(); renderViewport(); }
    else if (e.key === "Enter" && st.tool === "sampick" && samMultiMode && samCandHasMask) { e.preventDefault(); commitSamMultiCandidate(e.shiftKey ? "sub" : "add"); }
    else if (e.key === "Backspace" && st.tool === "sampick" && samMultiMode && samPinHistory.length) { e.preventDefault(); btnSamUndoPin.click(); }
    else if (e.key === "Enter" && st.tool === "poly" && polyPts.length >= 3) { e.preventDefault(); commitPolygon(e.shiftKey ? "sub" : st.opMode); }
    else if (e.key === "Backspace" && st.tool === "poly" && polyPts.length) { e.preventDefault(); polyPts.pop(); if (!polyPts.length) polyBar.classList.add("hidden"); renderViewport(); }
    else if (e.key === "Escape") {
      if (nameClickMode) {
        nameClickMode = false;
        btnNameClick.classList.remove("active");
        stage.style.cursor = st.tool === "hand" ? "grab" : "crosshair";
        scheduleRender();
      }
      else if (samPosPins.length || samNegPins.length) { clearSamMultiPins(true); }
      else if (polishActive) { btnPolishClose.click(); }
      else if (polyPts.length) { polyPts = []; polyBar.classList.add("hidden"); renderViewport(); }
      else if (detectItems.length) { clearSceneDetections(true); }
      else cleanup();
    }
  };
  const onKeyUp = (e) => {
    if (e.code === "Space") { st.spaceDown = false; stage.style.cursor = st.tool === "hand" ? "grab" : "crosshair"; }
    if (e.key === "Alt") { st.altHeld = false; st.altPeek = false; renderViewport(); }
  };
  const onResize = () => { resizeViewCanvas(); scheduleRender(); };
  let stageRO = null;
  if (typeof ResizeObserver !== "undefined") {
    stageRO = new ResizeObserver(() => {
      resizeViewCanvas();
      scheduleRender();
    });
    stageRO.observe(stage);
  }

  window.addEventListener("keydown", onKeyDown, true);
  window.addEventListener("keyup", onKeyUp, true);
  window.addEventListener("resize", onResize);

  function cleanup() {
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
    if (scrubTimer) { clearTimeout(scrubTimer); scrubTimer = 0; }
    if (trackedGrayTimer) { clearTimeout(trackedGrayTimer); trackedGrayTimer = 0; }
    if (stageRO) { stageRO.disconnect(); stageRO = null; }
    window.removeEventListener("keydown", onKeyDown, true);
    window.removeEventListener("keyup", onKeyUp, true);
    window.removeEventListener("resize", onResize);
    overlay.remove();
  }
  btnCancel.onclick = cleanup;

  // Save all edited Include (+) & Exclude (-) keyframe PNG masks + Empty Breaks + Exclude Mode + ID filter
  btnSave.onclick = async () => {
    btnSave.disabled = true;
    btnSave.textContent = "Saving...";
    try {
      const { finalKfMap, finalExcMap } = await flushDirtyBuffersToServer();
      const kfKeys = Object.keys(finalKfMap).map((k) => parseInt(k, 10)).sort((a, b) => a - b);
      const anchorFrame = finalKfMap[String(curFrame)] ? curFrame : (kfKeys.length ? kfKeys[0] : curFrame);
      const primaryMask = finalKfMap[String(anchorFrame)] || "";
      // Reset stale ID subset if keyframes were edited after the last Track Clip run
      const outObjIds = editedMasksSinceTrack ? "" : formatIdFilterSet(selectedObjIds, trackedObjects);

      onSave({
        maskFile: primaryMask,
        keyframeMasks: finalKfMap,
        excludeMasks: finalExcMap,
        emptyFrames: formatEmptyFramesSet(emptyFramesSet),
        excludeMode: curExcludeMode,
        videoMode: curVideoMode,
        trackObjectIds: outObjIds,
        trackNewPrompt: curTrackPrompt,
        excludePrompt: curExcPrompt,
        trackedObjects,
        frameIndex: anchorFrame,
        width: imgW,
        height: imgH,
      });
      cleanup();
    } catch (err) {
      console.error("[FrameMaskEditor] Save failed:", err);
      btnSave.textContent = "Save failed";
      btnSave.disabled = false;
    }
  };

  // Race-free loader: Include ALWAYS loads into loadIncCanvas, Exclude ALWAYS into loadExcCanvas!
  function loadEditorFrame(idx, isInitialOpen) {
    const seq = ++frameLoadSeq;
    trackedOverlayImg = null;
    trackedGrayImg = null;
    if (trackedGrayTimer) { clearTimeout(trackedGrayTimer); trackedGrayTimer = 0; }
    const q = new URLSearchParams({
      node_id: String(nodeId),
      wired: wired ? "1" : "0",
      source_mode: sourceMode || "input folder",
      media_file: mediaFile || "",
      index: String(idx),
      t: String(Date.now()),
    });
    const im = new Image();
    im.onload = () => {
      if (seq !== frameLoadSeq) return;
      imgObj = im;
      cachedLab = null;
      cachedSrcRgba = null;
      const firstInit = maskCanvas.width !== im.naturalWidth || maskCanvas.height !== im.naturalHeight;
      imgW = im.naturalWidth;
      imgH = im.naturalHeight;
      if (firstInit) {
        maskCanvas.width = imgW; maskCanvas.height = imgH;
        otherLayerCanvas.width = imgW; otherLayerCanvas.height = imgH;
        loadIncCanvas.width = imgW; loadIncCanvas.height = imgH;
        loadExcCanvas.width = imgW; loadExcCanvas.height = imgH;
        activeTintBuf = null;
        otherTintBuf = null;
      }

      const loadStoreInto = (store, targetCtx, allowWired, onDone) => {
        if (store.bufs.has(idx)) {
          const entry = store.bufs.get(idx);
          targetCtx.putImageData(entry.imageData, 0, 0);
          onDone(entry);
          return;
        }
        const savedFn = !store.del.has(idx) ? (store.saved[String(idx)] || "") : "";
        if (savedFn || allowWired) {
          const mq = new URLSearchParams({
            node_id: String(nodeId),
            mask_file: savedFn,
            index: String(idx),
            fallback_wired: allowWired ? "1" : "0",
            t: String(Date.now()),
          });
          const mim = new Image();
          mim.onload = () => {
            if (seq !== frameLoadSeq) return;
            targetCtx.fillStyle = "#000000";
            targetCtx.fillRect(0, 0, imgW, imgH);
            targetCtx.drawImage(mim, 0, 0, imgW, imgH);
            onDone(null);
          };
          mim.onerror = () => {
            if (seq !== frameLoadSeq) return;
            targetCtx.fillStyle = "#000000";
            targetCtx.fillRect(0, 0, imgW, imgH);
            onDone(null);
          };
          mim.src = api.apiURL(`/frame_mask_editor/mask?${mq.toString()}`);
          return;
        }
        targetCtx.fillStyle = "#000000";
        targetCtx.fillRect(0, 0, imgW, imgH);
        onDone(null);
      };

      const incStore = { saved: savedKfFiles, bufs: kfBuffers, del: deletedKfs };
      const excStore = { saved: savedExcFiles, bufs: excBuffers, del: deletedExcs };
      const allowWiredInc = Boolean(isInitialOpen && !Object.keys(savedKfFiles).length && !deletedKfs.has(idx));
      let doneCnt = 0;
      let incEntry = null;
      let excEntry = null;

      const tryFinish = () => {
        doneCnt += 1;
        if (doneCnt < 2 || seq !== frameLoadSeq) return;
        // Assign Include/Exclude strictly based on CURRENT activeLayer (eliminates layer-switch race!)
        if (activeLayer === "exclude") {
          maskCtx.drawImage(loadExcCanvas, 0, 0);
          otherLayerCtx.drawImage(loadIncCanvas, 0, 0);
          if (excEntry) {
            undoStack = excEntry.undoStack.length ? excEntry.undoStack.slice() : [maskCtx.getImageData(0, 0, imgW, imgH)];
            redoStack = excEntry.redoStack.slice();
            curFrameDirty = Boolean(excEntry.dirty);
          } else {
            undoStack = []; redoStack = []; curFrameDirty = false; pushUndo(false);
          }
        } else {
          maskCtx.drawImage(loadIncCanvas, 0, 0);
          otherLayerCtx.drawImage(loadExcCanvas, 0, 0);
          if (incEntry) {
            undoStack = incEntry.undoStack.length ? incEntry.undoStack.slice() : [maskCtx.getImageData(0, 0, imgW, imgH)];
            redoStack = incEntry.redoStack.slice();
            curFrameDirty = Boolean(incEntry.dirty);
          } else {
            undoStack = []; redoStack = []; curFrameDirty = false; pushUndo(false);
          }
        }
        invalidateActiveTint();
        invalidateOtherTint();
        frameReady = true;
        syncKfStrip();
        syncObjBar();
        if (trackedViewActive) fetchTrackedFrameFor(idx);
        if (isInitialOpen) fitToStage();
        else scheduleRender();
      };

      loadStoreInto(incStore, loadIncCtx, allowWiredInc, (entry) => { incEntry = entry; tryFinish(); });
      loadStoreInto(excStore, loadExcCtx, false, (entry) => { excEntry = entry; tryFinish(); });
    };
    im.src = api.apiURL(`/frame_mask_editor/frame?${q.toString()}`);
  }

  selectTool("brush");
  syncSideUI();
  syncModalMode();
  syncSamBar();
  loadEditorFrame(curFrame, true);
}

// ---------------------------------------------------------------------------
// AusBoss Node Card Builder
// ---------------------------------------------------------------------------
const NODE_DEFAULTS = {
  source_mode: "input folder",
  media_file: "",
  frame_index: 0,
  mask_file: "",
  mask_combine_mode: "replace_with_painted",
  sec_binarize: true,
  threshold: 0.5,
  min_island_area: 64,
  fill_pinholes_px: 32,
  edge_grow_px: 0,
  edge_refine: "smooth_edges",
  feather_px: 0,
  invert_mask: false,
  painted_area: "keep picture",
  overlay_style: "red_tint",
  video_mode: "single_seed_frame",
  birefnet_model: "auto",
  free_vram: false,
  keyframe_masks: "",
  track_new_prompt: "",
  track_det_threshold: 0.45,
  max_objects: 12,
  detect_interval: 2,
  empty_frames: "",
  exclude_masks: "",
  exclude_prompt: "",
  track_object_ids: "",
  temporal_smooth: 0,
  exclude_mode: "track_distractor_safe",
  wired_outputs: "",
};

/**
 * Inspect live LiteGraph links out of a FrameMaskEditor node (following Reroute,
 * bypassed pass-through nodes, and KJ SetNode -> GetNode virtual links) and return
 * a canonical sorted string like "1", "1,7", or "none" for cache-safe lazy output
 * allocation in Python.
 */
function computeActiveWiredOutputs(node) {
  const outs = node?.outputs;
  const graph = node?.graph || app?.graph;
  if (!Array.isArray(outs) || !outs.length) return "";
  if (!graph) return "";

  const linksMap = graph.links || {};
  const allNodes = graph._nodes || graph.nodes || [];
  const getLink = (lid) => {
    if (lid === null || lid === undefined) return null;
    if (typeof linksMap.get === "function") return linksMap.get(lid) || null;
    return linksMap[lid] || linksMap[String(lid)] || null;
  };
  const getNodeById = (nid) => {
    if (typeof graph.getNodeById === "function") return graph.getNodeById(nid);
    return allNodes.find((n) => String(n?.id) === String(nid)) || null;
  };

  const hasActiveConsumerFromNode = (startNode, visited) => {
    if (!startNode) return false;
    const key = String(startNode.id);
    if (visited.has(key)) return false;
    visited.add(key);

    // mode === 2 is LiteGraph NEVER (muted)
    if (startNode.mode === 2) return false;

    const nType = String(startNode.type || startNode.comfyClass || "");

    // Virtual SetNode -> resolve matching GetNode(s) by variable name
    if (nType === "SetNode") {
      const varName = String(startNode.widgets?.[0]?.value ?? startNode.widgets_values?.[0] ?? "");
      if (!varName) return true;
      for (const candidate of allNodes) {
        if (!candidate || candidate.mode === 2) continue;
        const cType = String(candidate.type || candidate.comfyClass || "");
        if (cType !== "GetNode") continue;
        const cVar = String(candidate.widgets?.[0]?.value ?? candidate.widgets_values?.[0] ?? "");
        if (cVar !== varName) continue;
        if (hasActiveConsumerFromOutputs(candidate, visited)) return true;
      }
      return false;
    }

    // Pass-through nodes (Reroute or mode === 4 bypassed): continue walking outputs
    if (nType === "Reroute" || nType === "RerouteNode" || startNode.mode === 4) {
      return hasActiveConsumerFromOutputs(startNode, visited);
    }

    return true;
  };

  const hasActiveConsumerFromOutputs = (srcNode, visited) => {
    const srcOuts = srcNode?.outputs;
    if (!Array.isArray(srcOuts)) return false;
    for (const o of srcOuts) {
      const oLinks = o?.links;
      if (!Array.isArray(oLinks) || !oLinks.length) continue;
      for (const lid of oLinks) {
        const lk = getLink(lid);
        if (!lk) continue;
        const tgt = getNodeById(lk.target_id);
        if (hasActiveConsumerFromNode(tgt, visited)) return true;
      }
    }
    return false;
  };

  const activeSlots = [];
  for (let slotIdx = 0; slotIdx < outs.length; slotIdx++) {
    const oLinks = outs[slotIdx]?.links;
    if (!Array.isArray(oLinks) || !oLinks.length) continue;
    let active = false;
    const visited = new Set([String(node.id)]);
    for (const lid of oLinks) {
      const lk = getLink(lid);
      if (!lk) continue;
      const tgt = getNodeById(lk.target_id);
      if (hasActiveConsumerFromNode(tgt, visited)) {
        active = true;
        break;
      }
    }
    if (active) activeSlots.push(slotIdx);
  }
  return activeSlots.length ? activeSlots.join(",") : "none";
}

function syncWiredOutputsWidget(node) {
  const w = node?.widgets?.find((x) => x?.name === "wired_outputs");
  if (!w) return;
  const next = computeActiveWiredOutputs(node);
  if (typeof next === "string" && w.value !== next) {
    w.value = next;
  }
}

function buildFrameMaskPanel(node) {
  const getW = (name) => node.widgets?.find((w) => w.name === name);
  const wSource = getW("source_mode");
  const wFile = getW("media_file");
  const wFrame = getW("frame_index");
  const wMaskFile = getW("mask_file");
  const wCombine = getW("mask_combine_mode");
  const wBin = getW("sec_binarize");
  const wThresh = getW("threshold");
  const wIsland = getW("min_island_area");
  const wPinhole = getW("fill_pinholes_px");
  const wGrow = getW("edge_grow_px");
  const wRefine = getW("edge_refine");
  const wFeather = getW("feather_px");
  const wInvert = getW("invert_mask");
  const wPaintArea = getW("painted_area");
  const wOverlay = getW("overlay_style");
  const wVideoMode = getW("video_mode");
  const wBirefModel = getW("birefnet_model");
  const wFreeVram = getW("free_vram");
  const wKfMasks = getW("keyframe_masks");
  const wTrackPrompt = getW("track_new_prompt");
  const wTrackThresh = getW("track_det_threshold");
  const wMaxObj = getW("max_objects");
  const wDetInt = getW("detect_interval");
  const wEmptyFrames = getW("empty_frames");
  const wExcMasks = getW("exclude_masks");
  const wExcPrompt = getW("exclude_prompt");
  const wTrackObjIds = getW("track_object_ids");
  const wTempSmooth = getW("temporal_smooth");
  const wExcMode = getW("exclude_mode");
  const wWiredOutputs = getW("wired_outputs");

  [
    wSource, wFile, wFrame, wMaskFile, wCombine,
    wBin, wThresh, wIsland, wPinhole, wGrow,
    wRefine, wFeather, wInvert, wPaintArea, wOverlay,
    wVideoMode, wBirefModel, wFreeVram,
    wKfMasks, wTrackPrompt, wTrackThresh, wMaxObj, wDetInt,
    wEmptyFrames, wExcMasks, wExcPrompt, wTrackObjIds, wTempSmooth, wExcMode,
    wWiredOutputs,
  ].forEach(hideRealWidget);

  const parseJsonMaskMap = (rawStr) => {
    const out = {};
    const raw = String(rawStr || "").trim();
    if (!raw) return out;
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        for (const [k, v] of Object.entries(parsed)) {
          const fi = parseInt(k, 10);
          if (Number.isFinite(fi) && fi >= 0 && typeof v === "string" && v.trim()) {
            out[String(fi)] = v.trim();
          }
        }
      }
    } catch {}
    return out;
  };

  const getKfMap = () => {
    const out = parseJsonMaskMap(wKfMasks?.value);
    if (!Object.keys(out).length && String(wMaskFile?.value || "").trim()) {
      const fi = Math.max(0, Math.round(Number(wFrame?.value ?? 0)));
      out[String(fi)] = String(wMaskFile.value).trim();
    }
    return out;
  };

  const setKfMap = (mapObj) => {
    const clean = {};
    Object.keys(mapObj || {})
      .map((k) => parseInt(k, 10))
      .filter((n) => Number.isFinite(n) && n >= 0)
      .sort((a, b) => a - b)
      .forEach((fi) => {
        const fn = String(mapObj[String(fi)] || "").trim();
        if (fn) clean[String(fi)] = fn;
      });
    setWidgetValue(node, wKfMasks, Object.keys(clean).length ? JSON.stringify(clean) : "");
    const curF = Math.max(0, Math.round(Number(wFrame?.value ?? 0)));
    const firstKey = Object.keys(clean)[0];
    setWidgetValue(node, wMaskFile, clean[String(curF)] || (firstKey !== undefined ? clean[firstKey] : ""));
  };

  const getExcMap = () => parseJsonMaskMap(wExcMasks?.value);

  const setExcMap = (mapObj) => {
    const clean = {};
    Object.keys(mapObj || {})
      .map((k) => parseInt(k, 10))
      .filter((n) => Number.isFinite(n) && n >= 0)
      .sort((a, b) => a - b)
      .forEach((fi) => {
        const fn = String(mapObj[String(fi)] || "").trim();
        if (fn) clean[String(fi)] = fn;
      });
    setWidgetValue(node, wExcMasks, Object.keys(clean).length ? JSON.stringify(clean) : "");
  };

  const meta = {
    frameCount: 1,
    width: 0,
    height: 0,
    wiredCached: false,
    refreshing: false,
    refreshMsg: "",
    refreshErr: false,
    drawerOpen: false,
    excDrawerOpen: false,
    previewReqId: 0,
    trackedObjects: [],
  };

  const isImagesWired = () => {
    const slot = node.inputs?.find((i) => i.name === "images");
    return Boolean(slot && slot.link !== null && slot.link !== undefined);
  };

  const root = document.createElement("div");
  root.className = "fme-root";

  // --- CARD 1: Source Switcher (Inputs | Outputs) + File Dropdown + Load ---
  const srcCard = document.createElement("div");
  srcCard.className = "fme-card";

  const wiredBanner = document.createElement("div");
  wiredBanner.className = "fme-wired-banner";
  wiredBanner.style.display = "none";
  const wiredStatusLeft = document.createElement("span");
  wiredStatusLeft.className = "fme-wired-status";
  wiredStatusLeft.textContent = "● Wired Input Active";
  const btnWiredRefresh = document.createElement("button");
  btnWiredRefresh.type = "button";
  btnWiredRefresh.className = "fme-wired-refresh";
  btnWiredRefresh.textContent = "↻ Refresh";
  btnWiredRefresh.title = "Queue ONLY the upstream input video into this node to load/refresh frames (never runs downstream samplers or renders).";
  btnWiredRefresh.addEventListener("pointerdown", (e) => e.stopPropagation());
  btnWiredRefresh.onclick = (e) => {
    e.stopPropagation();
    queueInputVideoRefresh();
  };
  wiredBanner.append(wiredStatusLeft, btnWiredRefresh);

  const seg = document.createElement("div");
  seg.className = "fme-seg";
  const bIn = document.createElement("button"); bIn.type = "button"; bIn.textContent = "Inputs";
  bIn.title = "Pick an image or video from ComfyUI's input folder.";
  const bOut = document.createElement("button"); bOut.type = "button"; bOut.textContent = "Outputs";
  bOut.title = "Pick an image or video from ComfyUI's output folder.";
  bIn.addEventListener("pointerdown", (e) => e.stopPropagation());
  bOut.addEventListener("pointerdown", (e) => e.stopPropagation());
  bIn.onclick = (e) => { e.stopPropagation(); setWidgetValue(node, wSource, "input folder"); refreshMediaList(); syncUI(); };
  bOut.onclick = (e) => { e.stopPropagation(); setWidgetValue(node, wSource, "output folder"); refreshMediaList(); syncUI(); };
  seg.append(bIn, bOut);

  const fileRow = document.createElement("div");
  fileRow.className = "fme-row";
  const fileSel = document.createElement("select");
  fileSel.className = "fme-select";
  fileSel.title = widgetTooltip(node, "media_file", wFile);
  fileSel.addEventListener("pointerdown", (e) => e.stopPropagation());
  fileSel.onchange = () => {
    setWidgetValue(node, wFile, fileSel.value);
    setWidgetValue(node, wFrame, 0);
    fetchMediaInfoAndPreview();
  };

  const hiddenUpload = document.createElement("input");
  hiddenUpload.type = "file";
  hiddenUpload.accept = "image/*,video/*";
  hiddenUpload.style.display = "none";
  hiddenUpload.onchange = async () => {
    const f = hiddenUpload.files?.[0];
    if (!f) return;
    const form = new FormData();
    form.append("file", f, f.name);
    try {
      const resp = await api.fetchApi("/frame_mask_editor/upload", { method: "POST", body: form });
      const data = await resp.json();
      if (data.ok) {
        setWidgetValue(node, wSource, "input folder");
        await refreshMediaList(data.media_file);
        setWidgetValue(node, wFile, data.media_file);
        setWidgetValue(node, wFrame, 0);
        fetchMediaInfoAndPreview();
      }
    } catch (err) {
      console.error("[FrameMaskEditor] Upload failed:", err);
    }
    hiddenUpload.value = "";
  };

  const btnLoad = document.createElement("button");
  btnLoad.type = "button"; btnLoad.className = "fme-btn"; btnLoad.textContent = "Load";
  btnLoad.title = "Upload a local image or video into ComfyUI's input folder.";
  btnLoad.addEventListener("pointerdown", (e) => e.stopPropagation());
  btnLoad.onclick = (e) => { e.stopPropagation(); hiddenUpload.click(); };

  const btnRefresh = document.createElement("button");
  btnRefresh.type = "button"; btnRefresh.className = "fme-btn icon"; btnRefresh.textContent = "↻";
  btnRefresh.title = "Refresh file list and preview frame.";
  btnRefresh.addEventListener("pointerdown", (e) => e.stopPropagation());
  btnRefresh.onclick = (e) => { e.stopPropagation(); refreshMediaList(); fetchMediaInfoAndPreview(); };

  fileRow.append(fileSel, btnLoad, btnRefresh, hiddenUpload);
  srcCard.append(wiredBanner, seg, fileRow);

  // --- Preview Box + Dimensions/Frame Readout ---
  const prevWrap = document.createElement("div");
  prevWrap.className = "fme-preview-wrap";
  prevWrap.title = "Live preview of the selected frame + painted mask overlay. Click to open the full-screen Precision Mask Editor.";
  const prevCanvas = document.createElement("canvas");
  prevCanvas.width = 320; prevCanvas.height = 186;
  const prevCtx = prevCanvas.getContext("2d");
  const prevHint = document.createElement("span");
  prevHint.className = "fme-preview-hint";
  prevHint.textContent = "Click to Edit Mask";
  prevWrap.append(prevCanvas, prevHint);
  prevWrap.addEventListener("pointerdown", (e) => e.stopPropagation());
  prevWrap.onclick = (e) => { e.stopPropagation(); launchEditor(); };

  const metaLine = document.createElement("div");
  metaLine.className = "fme-meta-line";
  metaLine.textContent = "No frame loaded";

  // --- Frame Select Bar (◀ [Frame Scrubber] ▶) ---
  const frameBar = document.createElement("div");
  frameBar.className = "fme-frame-bar";
  const bFPrev = document.createElement("button");
  bFPrev.type = "button"; bFPrev.className = "fme-btn icon"; bFPrev.textContent = "◀";
  bFPrev.title = "Step back 1 frame";
  bFPrev.addEventListener("pointerdown", (e) => e.stopPropagation());
  bFPrev.onclick = (e) => {
    e.stopPropagation();
    const next = clamp(Math.round(Number(wFrame?.value ?? 0)) - 1, 0, Math.max(0, meta.frameCount - 1));
    setWidgetValue(node, wFrame, next);
    syncUI();
    refreshPreviewCanvas();
  };

  const sFrame = makeScrubSlider({
    label: "Frame",
    getMin: () => 0,
    getMax: () => Math.max(1, meta.frameCount - 1),
    hardMin: () => 0,
    hardMax: () => Math.max(100000, meta.frameCount - 1),
    step: 1,
    isInt: true,
    formatVal: (v) => `${Math.round(v)} / ${Math.max(0, meta.frameCount - 1)}`,
    getVal: () => Number(wFrame?.value ?? 0),
    onChange: (v) => {
      setWidgetValue(node, wFrame, v);
      updateMetaLine();
      refreshPreviewCanvas();
    },
    tooltip: widgetTooltip(node, "frame_index", wFrame),
  });

  const bFNext = document.createElement("button");
  bFNext.type = "button"; bFNext.className = "fme-btn icon"; bFNext.textContent = "▶";
  bFNext.title = "Step forward 1 frame";
  bFNext.addEventListener("pointerdown", (e) => e.stopPropagation());
  bFNext.onclick = (e) => {
    e.stopPropagation();
    const next = clamp(Math.round(Number(wFrame?.value ?? 0)) + 1, 0, Math.max(0, meta.frameCount - 1));
    setWidgetValue(node, wFrame, next);
    syncUI();
    refreshPreviewCanvas();
  };

  const bCardBest = document.createElement("button");
  bCardBest.type = "button"; bCardBest.className = "fme-btn icon"; bCardBest.textContent = "⚡";
  bCardBest.title = "Auto-scan clip for the sharpest, least motion-blurred anchor frame and jump straight to it.";
  bCardBest.addEventListener("pointerdown", (e) => e.stopPropagation());
  bCardBest.onclick = async (e) => {
    e.stopPropagation();
    bCardBest.disabled = true;
    bCardBest.textContent = "…";
    try {
      const q = new URLSearchParams({
        node_id: String(node.id ?? 0),
        wired: isImagesWired() ? "1" : "0",
        source_mode: String(wSource?.value || "input folder"),
        media_file: String(wFile?.value || ""),
      });
      const resp = await api.fetchApi(`/frame_mask_editor/best_frame?${q.toString()}`);
      const d = await resp.json();
      if (d.ok && Number.isFinite(d.best_frame)) {
        setWidgetValue(node, wFrame, d.best_frame);
        syncUI();
        refreshPreviewCanvas();
      }
    } catch {} finally {
      bCardBest.disabled = false;
      bCardBest.textContent = "⚡";
    }
  };
  frameBar.append(bFPrev, sFrame.el, bFNext, bCardBest);

  // --- Saved Keyframe / Empty Break / Exclude Chips on Node Card ---
  const cardKfRow = document.createElement("div");
  cardKfRow.className = "fme-card-kf-row";
  cardKfRow.style.display = "none";

  // --- Top-Level Mode Switcher: Single Frame (SeC / MatAnyone) vs SAM 3.1 Video Track ---
  const computeTargetHeight = () => {
    const isTrack = String(wVideoMode?.value || "single_seed_frame") === "sam3_track_video";
    const chipCount =
      Object.keys(getKfMap()).length +
      Object.keys(getExcMap()).length +
      parseEmptyFramesStr(wEmptyFrames?.value, Math.max(0, meta.frameCount - 1)).size;
    let h = 548;
    if (isTrack) {
      if (chipCount > 0) h += 28;
      h += 116;
      if (meta.excDrawerOpen) {
        h += 72;
        if (meta.trackedObjects.length > 0) h += 34;
      }
    }
    if (meta.drawerOpen) h += 276;
    return h;
  };

  const applyCardHeight = () => {
    node.setSize([Math.max(node.size?.[0] || 372, 372), computeTargetHeight()]);
    node.setDirtyCanvas(true, true);
  };

  const vidModeRow = document.createElement("div");
  vidModeRow.className = "fme-seg";
  const vidModeBtns = [
    {
      val: "single_seed_frame",
      label: "🎯 Single Frame (SeC / MatAnyone)",
      tip: "Outputs a clean 1-frame (1, H, W) seed mask + anchor frame_index for SeCVideoSegmentation or MatAnyone 2. Hides video-tracking clutter while keeping Include (+) / Exclude (−) in the editor.",
    },
    {
      val: "sam3_track_video",
      label: "🎬 SAM 3.1 Video Track",
      tip: "Dynamically propagates ALL saved keyframes bidirectionally across the clip with Empty Stop Barriers, Auto-Detect arrivals, Safe Exclude tracking, and clickable Object IDs.",
    },
  ].map((o) => {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = o.label; b.title = o.tip;
    b.addEventListener("pointerdown", (e) => e.stopPropagation());
    b.onclick = (e) => {
      e.stopPropagation();
      setWidgetValue(node, wVideoMode, o.val);
      syncUI();
      applyCardHeight();
    };
    vidModeRow.appendChild(b);
    return { ...o, btn: b };
  });

  // --- Contextual SAM 3.1 Video Tracking Box (visible ONLY in sam3_track_video mode) ---
  const trackOptBox = document.createElement("div");
  trackOptBox.className = "fme-track-box hidden";

  const trkLbl = document.createElement("span");
  trkLbl.className = "fme-label";
  trkLbl.textContent = "SAM 3.1 Auto-Detect Arrivals (Optional)";
  trkLbl.title = widgetTooltip(node, "track_new_prompt", wTrackPrompt);

  const inpTrackPrompt = document.createElement("input");
  inpTrackPrompt.type = "text";
  inpTrackPrompt.className = "fme-track-input";
  inpTrackPrompt.placeholder = '+ Auto-detect: "pigeon, bird" or "snake"';
  inpTrackPrompt.title = widgetTooltip(node, "track_new_prompt", wTrackPrompt);
  inpTrackPrompt.addEventListener("pointerdown", (e) => e.stopPropagation());
  inpTrackPrompt.addEventListener("keydown", (e) => e.stopPropagation());
  inpTrackPrompt.addEventListener("input", () => {
    setWidgetValue(node, wTrackPrompt, inpTrackPrompt.value);
  });

  const trkGrid = document.createElement("div");
  trkGrid.style.cssText = "display:grid;grid-template-columns:1fr 1fr 1fr;gap:4px;";
  const sMaxObj = makeScrubSlider({
    label: "Max", getMin: 1, getMax: 32, hardMin: 1, hardMax: 64, step: 1, isInt: true,
    formatVal: (v) => `${Math.round(v)}`,
    getVal: () => Number(wMaxObj?.value ?? 12),
    onChange: (v) => setWidgetValue(node, wMaxObj, v),
    tooltip: widgetTooltip(node, "max_objects", wMaxObj),
  });
  const sDetInt = makeScrubSlider({
    label: "Every", getMin: 1, getMax: 15, hardMin: 1, hardMax: 30, step: 1, isInt: true,
    formatVal: (v) => `${Math.round(v)}f`,
    getVal: () => Number(wDetInt?.value ?? 2),
    onChange: (v) => setWidgetValue(node, wDetInt, v),
    tooltip: widgetTooltip(node, "detect_interval", wDetInt),
  });
  const sTrackThr = makeScrubSlider({
    label: "Thr", getMin: 0.15, getMax: 0.90, hardMin: 0.10, hardMax: 0.95, step: 0.05, isInt: false,
    formatVal: (v) => Number(v).toFixed(2),
    getVal: () => Number(wTrackThresh?.value ?? 0.45),
    onChange: (v) => setWidgetValue(node, wTrackThresh, v),
    tooltip: widgetTooltip(node, "track_det_threshold", wTrackThresh),
  });
  trkGrid.append(sMaxObj.el, sDetInt.el, sTrackThr.el);

  // Collapsible sub-section for Exclude Distractors & Clickable Object IDs
  const excDrawerHead = document.createElement("div");
  excDrawerHead.className = "fme-sub-drawer-head";
  const excDrawerTitle = document.createElement("span");
  excDrawerTitle.textContent = "▸ Exclude Distractors & Object IDs";
  const excDrawerMeta = document.createElement("span");
  excDrawerMeta.style.cssText = "color:#6e95a0;font-weight:600;text-transform:none;";
  excDrawerHead.append(excDrawerTitle, excDrawerMeta);

  const excDrawerBody = document.createElement("div");
  excDrawerBody.className = "fme-sub-drawer-body hidden";

  const inpExcPrompt = document.createElement("input");
  inpExcPrompt.type = "text";
  inpExcPrompt.className = "fme-track-input";
  inpExcPrompt.style.borderColor = "#4b2327";
  inpExcPrompt.placeholder = '− Exclude distractors: "person, statue, shadow"';
  inpExcPrompt.title = widgetTooltip(node, "exclude_prompt", wExcPrompt);
  inpExcPrompt.addEventListener("pointerdown", (e) => e.stopPropagation());
  inpExcPrompt.addEventListener("keydown", (e) => e.stopPropagation());
  inpExcPrompt.addEventListener("input", () => {
    setWidgetValue(node, wExcPrompt, inpExcPrompt.value);
  });

  const excModeRow = document.createElement("div");
  excModeRow.className = "fme-pills";
  const excModeBtns = [
    {
      val: "track_distractor_safe",
      label: "Exclude: Safe Track",
      tip: "Tracks painted Exclude (−) distractors across the clip with automatic runaway-area & positive-subject collision guards.",
    },
    {
      val: "local_frames_only",
      label: "Exclude: Local Only",
      tip: "Subtracts painted Exclude (−) masks strictly on the exact frames you painted them (zero SAM 3 drift).",
    },
  ].map((o) => {
    const b = document.createElement("button");
    b.type = "button"; b.className = "fme-pill"; b.textContent = o.label; b.title = o.tip;
    b.addEventListener("pointerdown", (e) => e.stopPropagation());
    b.onclick = (e) => { e.stopPropagation(); setWidgetValue(node, wExcMode, o.val); syncUI(); };
    excModeRow.appendChild(b);
    return { ...o, btn: b };
  });

  const cardObjRow = document.createElement("div");
  cardObjRow.className = "fme-card-obj-row";
  cardObjRow.style.display = "none";

  excDrawerBody.append(inpExcPrompt, excModeRow, cardObjRow);
  excDrawerHead.addEventListener("pointerdown", (e) => e.stopPropagation());
  excDrawerHead.onclick = (e) => {
    e.stopPropagation();
    meta.excDrawerOpen = !meta.excDrawerOpen;
    syncUI();
    applyCardHeight();
  };

  trackOptBox.append(trkLbl, inpTrackPrompt, trkGrid, excDrawerHead, excDrawerBody);

  // --- Collapsible Drawer: SEC-4B TRACKING & MASK POLISH ---
  const drawerHead = document.createElement("div");
  drawerHead.className = "fme-drawer-head";
  drawerHead.title = "Click to expand SeC-4B binary threshold, speckle cleanup, pinhole fill, edge refine, and mask combine settings.";
  const drawerTitle = document.createElement("span");
  drawerTitle.textContent = "▸ SEC-4B TRACKING & MASK POLISH";
  const drawerStatus = document.createElement("span");
  drawerStatus.style.cssText = "color:#8daeb8;font-weight:600;text-transform:none;letter-spacing:0;";
  drawerHead.append(drawerTitle, drawerStatus);

  const drawerBody = document.createElement("div");
  drawerBody.className = "fme-drawer-body hidden";

  // Combine mode pills
  const combRow = document.createElement("div");
  combRow.className = "fme-pills";
  const combBtns = [
    { val: "replace_with_painted", label: "Painted", tip: "Use your painted mask directly (falls back to wired input mask if nothing painted)." },
    { val: "add_to_input", label: "+ Add", tip: "Add your painted strokes on top of the wired input mask." },
    { val: "subtract_from_input", label: "− Sub", tip: "Subtract your painted strokes out of the wired input mask." },
    { val: "input_only", label: "Input Only", tip: "Ignore painted edits and pass the wired input mask through SeC polish." },
  ].map((o) => {
    const b = document.createElement("button");
    b.type = "button"; b.className = "fme-pill"; b.textContent = o.label; b.title = o.tip;
    b.addEventListener("pointerdown", (e) => e.stopPropagation());
    b.onclick = (e) => { e.stopPropagation(); setWidgetValue(node, wCombine, o.val); syncUI(); };
    combRow.appendChild(b);
    return { ...o, btn: b };
  });

  // Edge refine pills (2 compact rows: Standard + Guided Edge Snap)
  const refWrap = document.createElement("div");
  refWrap.style.cssText = "display:flex;flex-direction:column;gap:4px;";
  const refRow1 = document.createElement("div");
  refRow1.className = "fme-pills";
  const refRow2 = document.createElement("div");
  refRow2.className = "fme-pills";
  const refDefs = [
    { row: refRow1, val: "smooth_edges", label: "Smooth", tip: "Removes shaky brush jaggies so SeC-4B's SAM2 memory locks cleanly." },
    { row: refRow1, val: "none", label: "Raw Pixels", tip: "No edge smoothing — keeps exact raw painted pixels." },
    { row: refRow1, val: "grabcut_snap", label: "GrabCut", tip: "Snaps painted edges onto the frame's real RGB silhouette inside a narrow band." },
    { row: refRow2, val: "guided_snap", label: "Guided (RGB)", tip: "Zero-dependency 3-channel RGB Color Guided Filter (r=6, eps=1e-3) for clothing borders, limbs, and hair." },
    { row: refRow2, val: "guided_thin_snap", label: "Beads (LAB)", tip: "Chroma-boosted CIELAB 2-pass guided filter (r=3->2) engineered for 2-6px beads, threads, jewelry, and borders against skin." },
    { row: refRow2, val: "birefnet_fine_edges", label: "BiRefNet Fine", tip: "Boundary-aware BiRefNet fusion: refines outer subject hair/fur strands while keeping interior splits & painted edges untouched (disable SeC Binary for soft alpha)." },
  ];
  const refBtns = refDefs.map((o) => {
    const b = document.createElement("button");
    b.type = "button"; b.className = "fme-pill"; b.textContent = o.label; b.title = o.tip;
    b.addEventListener("pointerdown", (e) => e.stopPropagation());
    b.onclick = (e) => { e.stopPropagation(); setWidgetValue(node, wRefine, o.val); syncUI(); };
    o.row.appendChild(b);
    return { ...o, btn: b };
  });
  refWrap.append(refRow1, refRow2);

  // Toggle chips: SeC Binary, Invert, Painted Area
  const chipRow = document.createElement("div");
  chipRow.className = "fme-pills";
  const cBin = makeToggleChip("SeC Binary >0.5", () => { setWidgetValue(node, wBin, !Boolean(wBin?.value)); syncUI(); }, widgetTooltip(node, "sec_binarize", wBin));
  const cInv = makeToggleChip("Invert", () => { setWidgetValue(node, wInvert, !Boolean(wInvert?.value)); syncUI(); }, widgetTooltip(node, "invert_mask", wInvert));
  const cFill = makeToggleChip("Fill Output", () => {
    const next = String(wPaintArea?.value) === "fill" ? "keep picture" : "fill";
    setWidgetValue(node, wPaintArea, next);
    syncUI();
  }, widgetTooltip(node, "painted_area", wPaintArea));
  chipRow.append(cBin, cInv, cFill);

  const gSliders = document.createElement("div");
  gSliders.className = "fme-grid2";
  const sThresh = makeScrubSlider({
    label: "Cutoff", getMin: 0.05, getMax: 0.95, step: 0.05, isInt: false,
    formatVal: (v) => Number(v).toFixed(2),
    getVal: () => Number(wThresh?.value ?? 0.5),
    onChange: (v) => setWidgetValue(node, wThresh, v),
    tooltip: widgetTooltip(node, "threshold", wThresh),
  });
  const sIsland = makeScrubSlider({
    label: "Speckle", getMin: 0, getMax: 500, hardMin: 0, hardMax: 10000, step: 8, isInt: true,
    formatVal: (v) => `${Math.round(v)}px`,
    getVal: () => Number(wIsland?.value ?? 64),
    onChange: (v) => setWidgetValue(node, wIsland, v),
    tooltip: widgetTooltip(node, "min_island_area", wIsland),
  });
  const sPin = makeScrubSlider({
    label: "Pinhole", getMin: 0, getMax: 500, hardMin: 0, hardMax: 10000, step: 8, isInt: true,
    formatVal: (v) => `${Math.round(v)}px`,
    getVal: () => Number(wPinhole?.value ?? 32),
    onChange: (v) => setWidgetValue(node, wPinhole, v),
    tooltip: widgetTooltip(node, "fill_pinholes_px", wPinhole),
  });
  const sGrow = makeScrubSlider({
    label: "Grow", getMin: -32, getMax: 32, hardMin: -64, hardMax: 64, step: 1, isInt: true,
    formatVal: (v) => `${v > 0 ? "+" : ""}${Math.round(v)}px`,
    getVal: () => Number(wGrow?.value ?? 0),
    onChange: (v) => setWidgetValue(node, wGrow, v),
    tooltip: widgetTooltip(node, "edge_grow_px", wGrow),
  });
  gSliders.append(sThresh.el, sIsland.el, sPin.el, sGrow.el);

  const gFeatherTemp = document.createElement("div");
  gFeatherTemp.className = "fme-grid2";
  const sFeather = makeScrubSlider({
    label: "Feather", getMin: 0, getMax: 64, step: 1, isInt: true,
    formatVal: (v) => `${Math.round(v)}px`,
    getVal: () => Number(wFeather?.value ?? 0),
    onChange: (v) => setWidgetValue(node, wFeather, v),
    tooltip: widgetTooltip(node, "feather_px", wFeather),
  });
  const sTempSmooth = makeScrubSlider({
    label: "Anti-Flicker", getMin: 0, getMax: 5, step: 1, isInt: true,
    formatVal: (v) => (Math.round(v) > 0 ? `${Math.round(v)}f` : "Off"),
    getVal: () => Number(wTempSmooth?.value ?? 0),
    onChange: (v) => setWidgetValue(node, wTempSmooth, v),
    tooltip: widgetTooltip(node, "temporal_smooth", wTempSmooth),
  });
  gFeatherTemp.append(sFeather.el, sTempSmooth.el);

  // Mask Overlay Output Style row (image+mask embedded, tinted, or color-coded ID labels)
  const ovRow = document.createElement("div");
  ovRow.className = "fme-row";
  const ovLbl = document.createElement("span");
  ovLbl.className = "fme-label";
  ovLbl.textContent = "Mask Overlay Out";
  ovLbl.title = widgetTooltip(node, "overlay_style", wOverlay);
  const ovSel = document.createElement("select");
  ovSel.className = "fme-select";
  ovSel.title = widgetTooltip(node, "overlay_style", wOverlay);
  [
    { val: "red_tint", label: "Red Tint + Outline" },
    { val: "teal_tint", label: "Teal Tint + Outline" },
    { val: "green_tint", label: "Green Tint + Outline" },
    { val: "contour_only", label: "Outline Contour Only" },
    { val: "cutout_dim_bg", label: "Cutout (Dim BG 25%)" },
    { val: "rgba_embedded", label: "RGBA Alpha Embedded" },
    { val: "id_labels", label: "Object IDs + Labels" },
  ].forEach((o) => {
    const opt = document.createElement("option");
    opt.value = o.val; opt.textContent = o.label;
    ovSel.appendChild(opt);
  });
  ovSel.addEventListener("pointerdown", (e) => e.stopPropagation());
  ovSel.onchange = () => { setWidgetValue(node, wOverlay, ovSel.value); syncUI(); };
  ovRow.append(ovLbl, ovSel);

  // BiRefNet Model selector + Free VRAM toggle row
  const aiOptRow = document.createElement("div");
  aiOptRow.className = "fme-row";
  const bgSel = document.createElement("select");
  bgSel.className = "fme-select";
  bgSel.title = widgetTooltip(node, "birefnet_model", wBirefModel);
  const bgChoices = Array.isArray(wBirefModel?.options?.values) && wBirefModel.options.values.length
    ? wBirefModel.options.values
    : ["auto"];
  bgChoices.forEach((m) => {
    const opt = document.createElement("option");
    opt.value = m;
    opt.textContent = m === "auto" ? "BiRefNet: Auto" : m;
    bgSel.appendChild(opt);
  });
  bgSel.addEventListener("pointerdown", (e) => e.stopPropagation());
  bgSel.onchange = () => { setWidgetValue(node, wBirefModel, bgSel.value); syncUI(); };

  const cFreeVram = makeToggleChip(
    "Free VRAM",
    () => { setWidgetValue(node, wFreeVram, !Boolean(wFreeVram?.value)); syncUI(); },
    widgetTooltip(node, "free_vram", wFreeVram)
  );
  cFreeVram.style.flex = "0 0 auto";
  aiOptRow.append(bgSel, cFreeVram);

  drawerBody.append(combRow, refWrap, chipRow, gSliders, gFeatherTemp, ovRow, aiOptRow);

  const drawerCard = document.createElement("div");
  drawerCard.className = "fme-card";
  drawerCard.style.padding = "5px 7px";
  drawerCard.append(drawerHead, drawerBody);

  drawerHead.addEventListener("pointerdown", (e) => e.stopPropagation());
  drawerHead.onclick = (e) => {
    e.stopPropagation();
    meta.drawerOpen = !meta.drawerOpen;
    drawerBody.classList.toggle("hidden", !meta.drawerOpen);
    syncUI();
    applyCardHeight();
  };

  // --- Bottom Action Buttons (matching AusBoss image!) ---
  const actRow = document.createElement("div");
  actRow.className = "fme-actions";
  const btnOpenEd = document.createElement("button");
  btnOpenEd.type = "button"; btnOpenEd.className = "fme-btn primary"; btnOpenEd.textContent = "Open Mask Editor";
  btnOpenEd.title = "Open full-screen Precision VFX Mask Editor (Multi-Keyframe, SAM 3 Pick & Text Find, BiRefNet Subject/BG, LAB Wand, Smart Brush, Polygon Roto, 1600% zoom).";
  btnOpenEd.addEventListener("pointerdown", (e) => e.stopPropagation());
  btnOpenEd.onclick = (e) => { e.stopPropagation(); launchEditor(); };

  const btnClearMask = document.createElement("button");
  btnClearMask.type = "button"; btnClearMask.className = "fme-btn"; btnClearMask.textContent = "Clear Masks";
  btnClearMask.title = "Remove all saved Include, Exclude, and Empty Break masks on this node.";
  btnClearMask.addEventListener("pointerdown", (e) => e.stopPropagation());
  btnClearMask.onclick = (e) => {
    e.stopPropagation();
    setWidgetValue(node, wMaskFile, "");
    setWidgetValue(node, wKfMasks, "");
    setWidgetValue(node, wExcMasks, "");
    setWidgetValue(node, wEmptyFrames, "");
    setWidgetValue(node, wTrackObjIds, "");
    meta.trackedObjects = [];
    syncUI();
    applyCardHeight();
    refreshPreviewCanvas();
  };

  const btnReset = document.createElement("button");
  btnReset.type = "button"; btnReset.className = "fme-btn"; btnReset.textContent = "Reset";
  btnReset.title = "Reset frame index, masks, empty breaks, exclude layer, tracking prompts, and polish parameters to defaults.";
  btnReset.addEventListener("pointerdown", (e) => e.stopPropagation());
  btnReset.onclick = (e) => {
    e.stopPropagation();
    setWidgetValue(node, wFrame, 0);
    setWidgetValue(node, wMaskFile, "");
    setWidgetValue(node, wKfMasks, "");
    setWidgetValue(node, wCombine, "replace_with_painted");
    setWidgetValue(node, wBin, true);
    setWidgetValue(node, wThresh, 0.5);
    setWidgetValue(node, wIsland, 64);
    setWidgetValue(node, wPinhole, 32);
    setWidgetValue(node, wGrow, 0);
    setWidgetValue(node, wRefine, "smooth_edges");
    setWidgetValue(node, wFeather, 0);
    setWidgetValue(node, wInvert, false);
    setWidgetValue(node, wPaintArea, "keep picture");
    setWidgetValue(node, wOverlay, "red_tint");
    setWidgetValue(node, wVideoMode, "single_seed_frame");
    setWidgetValue(node, wBirefModel, "auto");
    setWidgetValue(node, wFreeVram, false);
    setWidgetValue(node, wTrackPrompt, "");
    setWidgetValue(node, wTrackThresh, 0.45);
    setWidgetValue(node, wMaxObj, 12);
    setWidgetValue(node, wDetInt, 2);
    setWidgetValue(node, wEmptyFrames, "");
    setWidgetValue(node, wExcMasks, "");
    setWidgetValue(node, wExcPrompt, "");
    setWidgetValue(node, wTrackObjIds, "");
    setWidgetValue(node, wTempSmooth, 0);
    setWidgetValue(node, wExcMode, "track_distractor_safe");
    meta.trackedObjects = [];
    syncUI();
    applyCardHeight();
    refreshPreviewCanvas();
  };
  actRow.append(btnOpenEd, btnClearMask, btnReset);

  root.append(vidModeRow, srcCard, prevWrap, metaLine, frameBar, cardKfRow, trackOptBox, drawerCard, actRow);

  function updateMetaLine() {
    const idx = Math.round(Number(wFrame?.value ?? 0));
    const kfKeys = Object.keys(getKfMap());
    const excKeys = Object.keys(getExcMap());
    const empCnt = parseEmptyFramesStr(wEmptyFrames?.value, Math.max(0, meta.frameCount - 1)).size;
    const tags = [];
    if (kfKeys.length > 1) tags.push(`${kfKeys.length} KF ✓`);
    else if (kfKeys.length === 1) tags.push(`F${kfKeys[0]} ✓`);
    if (empCnt > 0) tags.push(`⛔${empCnt}`);
    if (excKeys.length > 0) tags.push(`−${excKeys.length}`);
    const maskTag = tags.length ? ` · ${tags.join(" ")}` : "";
    if (meta.width > 0 && meta.height > 0) {
      metaLine.textContent = `${meta.width}×${meta.height} · F ${idx}/${Math.max(0, meta.frameCount - 1)}${maskTag}`;
    } else {
      metaLine.textContent = isImagesWired() ? "Wired video — Click ↻ Refresh to queue input" : "Select or load a media file";
    }
  }

  async function refreshMediaList(preferredValue = null) {
    const sm = String(wSource?.value || "input folder");
    try {
      const resp = await api.fetchApi(`/frame_mask_editor/list_media?source_mode=${encodeURIComponent(sm)}`);
      const data = await resp.json();
      const files = Array.isArray(data.files) ? data.files : [];
      const cur = preferredValue !== null ? preferredValue : String(wFile?.value || "");
      fileSel.innerHTML = "";
      if (!files.length) {
        const opt = document.createElement("option");
        opt.value = ""; opt.textContent = "(No media files found)";
        fileSel.appendChild(opt);
      } else {
        files.forEach((f) => {
          const opt = document.createElement("option");
          opt.value = f; opt.textContent = f;
          fileSel.appendChild(opt);
        });
        if (cur && files.includes(cur)) {
          fileSel.value = cur;
        } else {
          fileSel.value = files[0];
          setWidgetValue(node, wFile, files[0]);
        }
      }
    } catch (err) {
      console.warn("[FrameMaskEditor] Failed to list media:", err);
    }
  }

  async function fetchMediaInfoAndPreview() {
    const wired = isImagesWired();
    const q = new URLSearchParams({
      node_id: String(node.id ?? 0),
      wired: wired ? "1" : "0",
      source_mode: String(wSource?.value || "input folder"),
      media_file: String(wFile?.value || ""),
    });
    try {
      const resp = await api.fetchApi(`/frame_mask_editor/media_info?${q.toString()}`);
      const data = await resp.json();
      if (data.ok) {
        meta.frameCount = Math.max(1, Number(data.frame_count || 1));
        meta.width = Number(data.width || 0);
        meta.height = Number(data.height || 0);
        meta.wiredCached = data.source === "wired";
      } else if (wired) {
        meta.wiredCached = false;
      }
    } catch {}
    syncUI();
    refreshPreviewCanvas();
  }

  function refreshPreviewCanvas() {
    const reqId = ++meta.previewReqId;
    const wired = isImagesWired();
    const idx = Math.round(Number(wFrame?.value ?? 0));
    const q = new URLSearchParams({
      node_id: String(node.id ?? 0),
      wired: wired ? "1" : "0",
      source_mode: String(wSource?.value || "input folder"),
      media_file: String(wFile?.value || ""),
      index: String(idx),
      max_dim: "520",
      t: String(Date.now()),
    });

    const drawEmpty = (msg) => {
      prevCtx.clearRect(0, 0, prevCanvas.width, prevCanvas.height);
      prevCtx.fillStyle = "#070b0d";
      prevCtx.fillRect(0, 0, prevCanvas.width, prevCanvas.height);
      prevCtx.fillStyle = "#5c7b85";
      prevCtx.font = "12px Inter, sans-serif";
      prevCtx.textAlign = "center";
      prevCtx.fillText(msg, prevCanvas.width * 0.5, prevCanvas.height * 0.5);
    };

    const im = new Image();
    im.onload = () => {
      if (reqId !== meta.previewReqId) return;
      const cw = prevCanvas.width, ch = prevCanvas.height;
      prevCtx.clearRect(0, 0, cw, ch);
      prevCtx.fillStyle = "#070b0d";
      prevCtx.fillRect(0, 0, cw, ch);
      const scale = Math.min(cw / im.naturalWidth, ch / im.naturalHeight);
      const dw = im.naturalWidth * scale, dh = im.naturalHeight * scale;
      const dx = (cw - dw) * 0.5, dy = (ch - dh) * 0.5;
      prevCtx.drawImage(im, dx, dy, dw, dh);

      // Composite ONLY this frame's own saved keyframe & exclude masks (never overlay another frame's mask!)
      const kfMap = getKfMap();
      const excMap = getExcMap();
      const empSet = parseEmptyFramesStr(wEmptyFrames?.value, Math.max(0, meta.frameCount - 1));
      const maskForThisFrame = kfMap[String(idx)] || "";
      const excForThisFrame = excMap[String(idx)] || "";
      const hasAnyPainted = Object.keys(kfMap).length > 0;

      const compositeCardMask = (maskFn, fallbackWired, rgb, alphaMul) => {
        const mq = new URLSearchParams({
          node_id: String(node.id ?? 0),
          mask_file: maskFn,
          index: String(idx),
          fallback_wired: fallbackWired ? "1" : "0",
          t: String(Date.now()),
        });
        const mim = new Image();
        mim.onload = () => {
          if (reqId !== meta.previewReqId) return;
          const off = document.createElement("canvas");
          off.width = Math.max(1, Math.round(dw));
          off.height = Math.max(1, Math.round(dh));
          const octx = off.getContext("2d");
          octx.drawImage(mim, 0, 0, off.width, off.height);
          const imgd = octx.getImageData(0, 0, off.width, off.height);
          const d = imgd.data;
          for (let i = 0; i < d.length; i += 4) {
            const m = d[i];
            d[i] = rgb[0]; d[i + 1] = rgb[1]; d[i + 2] = rgb[2];
            d[i + 3] = Math.round(m * alphaMul);
          }
          octx.putImageData(imgd, 0, 0);
          prevCtx.drawImage(off, dx, dy, dw, dh);
        };
        mim.src = api.apiURL(`/frame_mask_editor/mask?${mq.toString()}`);
      };

      if (maskForThisFrame || (!hasAnyPainted && !empSet.has(idx))) {
        compositeCardMask(maskForThisFrame, !hasAnyPainted, [239, 68, 68], 0.55);
      }
      if (excForThisFrame) {
        compositeCardMask(excForThisFrame, false, [251, 146, 60], 0.45);
      }
      if (empSet.has(idx)) {
        prevCtx.save();
        prevCtx.fillStyle = "rgba(92, 25, 31, 0.90)";
        prevCtx.fillRect(6, 6, 118, 20);
        prevCtx.strokeStyle = "#f87171";
        prevCtx.strokeRect(6, 6, 118, 20);
        prevCtx.fillStyle = "#fecaca";
        prevCtx.font = "700 10px Inter, sans-serif";
        prevCtx.fillText("⛔ EMPTY BREAK", 13, 19);
        prevCtx.restore();
      }
    };
    im.onerror = () => {
      if (reqId !== meta.previewReqId) return;
      drawEmpty(wired ? "Click ↻ Refresh to queue wired video" : "Load or pick an image/video");
    };
    im.src = api.apiURL(`/frame_mask_editor/frame?${q.toString()}`);
  }

  async function queueInputVideoRefresh() {
    if (meta.refreshing) return { ok: false, error: "Refresh already in progress" };
    if (!isImagesWired()) {
      await refreshMediaList();
      await fetchMediaInfoAndPreview();
      return { ok: true, frameCount: meta.frameCount, width: meta.width, height: meta.height };
    }
    if (node.mode === 2 || node.mode === 4) {
      meta.refreshErr = true;
      meta.refreshMsg = "Un-bypass node to refresh video";
      syncUI();
      return { ok: false, error: "Node is muted/bypassed — un-bypass it first" };
    }

    meta.refreshing = true;
    meta.refreshErr = false;
    meta.refreshMsg = "Queuing input video…";
    syncUI();

    const cleanupFns = [];
    let settled = false;
    let timeoutId = 0;

    try {
      // 1. Bump per-node refresh nonce so IS_CHANGED guarantees fresh _LIVE_NODE_CACHE population
      try {
        await api.fetchApi("/frame_mask_editor/prepare_refresh", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ node_id: String(node.id ?? 0) }),
        });
      } catch {}

      // 2. Serialize graph (resolves GetNode/SetNode virtual links into real [srcId, slot] edges)
      const full = await app.graphToPrompt();
      const output = full?.output || {};
      let targetKey = String(node.id);
      if (!output[targetKey]) {
        const suffix = `:${node.id}`;
        const match = Object.keys(output).find((k) => k === targetKey || k.endsWith(suffix));
        if (match) targetKey = match;
      }
      if (!output[targetKey]) {
        throw new Error("Node not active in graph (check bypass/subgraph)");
      }

      // 3. Collect ONLY this node + upstream ancestors of `images` (and `mask` if wired).
      //    Excludes sam3_model/sam3_clip (avoids heavy checkpoint load) & ALL downstream nodes!
      const cloneObj = (obj) => (typeof structuredClone === "function" ? structuredClone(obj) : JSON.parse(JSON.stringify(obj)));
      const subOutput = {};
      const tgtClone = cloneObj(output[targetKey]);
      if (tgtClone.inputs) {
        tgtClone.inputs.video_mode = "single_seed_frame";
        tgtClone.inputs.edge_refine = "none";
        tgtClone.inputs.free_vram = false;
        delete tgtClone.inputs.sam3_model;
        delete tgtClone.inputs.sam3_clip;
      }
      subOutput[targetKey] = tgtClone;

      const visited = new Set([targetKey]);
      const bfs = [];
      const enqueueInputRefs = (nodeDef) => {
        const ins = nodeDef?.inputs || {};
        for (const val of Object.values(ins)) {
          if (Array.isArray(val) && val.length >= 2 && (typeof val[0] === "string" || typeof val[0] === "number")) {
            const srcId = String(val[0]);
            if (!visited.has(srcId) && output[srcId]) {
              visited.add(srcId);
              bfs.push(srcId);
            }
          }
        }
      };
      enqueueInputRefs(tgtClone);
      while (bfs.length) {
        const cur = bfs.shift();
        const cloned = cloneObj(output[cur]);
        subOutput[cur] = cloned;
        enqueueInputRefs(cloned);
      }

      // 4. Arm completion listeners BEFORE submitting partial prompt to eliminate race conditions
      let expectedPromptId = null;
      const donePromise = new Promise((resolve, reject) => {
        const finish = (ok, errMsg = "") => {
          if (settled) return;
          settled = true;
          if (timeoutId) { clearTimeout(timeoutId); timeoutId = 0; }
          cleanupFns.splice(0).forEach((fn) => { try { fn(); } catch {} });
          if (ok) resolve(true);
          else reject(new Error(errMsg || "Refresh execution failed"));
        };
        const listen = (evName, handler) => {
          api.addEventListener(evName, handler);
          cleanupFns.push(() => api.removeEventListener(evName, handler));
        };
        listen("executed", (ev) => {
          const d = ev?.detail || {};
          if (String(d.node) === targetKey || (expectedPromptId && d.prompt_id === expectedPromptId && String(d.node) === targetKey)) {
            finish(true);
          }
        });
        listen("execution_cached", (ev) => {
          const d = ev?.detail || {};
          if (expectedPromptId && d.prompt_id === expectedPromptId && Array.isArray(d.nodes) && d.nodes.map(String).includes(targetKey)) {
            finish(true);
          }
        });
        listen("execution_success", (ev) => {
          const d = ev?.detail || {};
          if (expectedPromptId && d.prompt_id === expectedPromptId) {
            finish(true);
          }
        });
        listen("execution_error", (ev) => {
          const d = ev?.detail || {};
          if (!expectedPromptId || d.prompt_id === expectedPromptId) {
            finish(false, d.exception_message || "Upstream video node failed");
          }
        });
        listen("execution_interrupted", (ev) => {
          const d = ev?.detail || {};
          if (!expectedPromptId || d.prompt_id === expectedPromptId) {
            finish(false, "Interrupted");
          }
        });
        timeoutId = setTimeout(() => finish(false, "Timed out waiting for input video"), 120000);
      });

      const qRes = await api.queuePrompt(0, { output: subOutput, workflow: full.workflow });
      if (qRes?.error) {
        const msg = typeof qRes.error === "string" ? qRes.error : (qRes.error.message || "Queue error");
        throw new Error(msg);
      }
      if (qRes?.node_errors && Object.keys(qRes.node_errors).length > 0) {
        const firstKey = Object.keys(qRes.node_errors)[0];
        const firstErr = qRes.node_errors[firstKey]?.errors?.[0]?.message || `Node #${firstKey} error`;
        throw new Error(firstErr);
      }
      expectedPromptId = qRes?.prompt_id || null;

      await donePromise;
      await fetchMediaInfoAndPreview();

      // Clamp frame_index cleanly if the new clip is shorter than the previous selection
      const curIdx = Math.round(Number(wFrame?.value ?? 0));
      if (meta.frameCount > 0 && curIdx >= meta.frameCount) {
        setWidgetValue(node, wFrame, Math.max(0, meta.frameCount - 1));
      }

      meta.refreshErr = false;
      meta.refreshMsg = `✓ Refreshed · ${meta.frameCount}f`;
      syncUI();
      refreshPreviewCanvas();
      setTimeout(() => {
        if (!meta.refreshing && meta.refreshMsg.startsWith("✓")) {
          meta.refreshMsg = "";
          syncUI();
        }
      }, 2500);
      return { ok: true, frameCount: meta.frameCount, width: meta.width, height: meta.height };
    } catch (err) {
      if (timeoutId) { clearTimeout(timeoutId); timeoutId = 0; }
      cleanupFns.splice(0).forEach((fn) => { try { fn(); } catch {} });
      const msg = String(err?.message || err || "Refresh failed").slice(0, 64);
      meta.refreshErr = true;
      meta.refreshMsg = msg;
      console.warn("[FrameMaskEditor] Refresh input video failed:", err);
      syncUI();
      return { ok: false, error: msg };
    } finally {
      meta.refreshing = false;
      syncUI();
    }
  }

  async function launchEditor() {
    const wired = isImagesWired();
    if (wired && !meta.wiredCached) {
      const go = confirm(
        "Wired input video is not cached yet.\n\nClick OK to queue ONLY the upstream input video into this node now (downstream samplers will not run) and open the Mask Editor."
      );
      if (!go) return;
      const res = await queueInputVideoRefresh();
      if (!res?.ok || !meta.wiredCached) return;
    }
    if (!wired && !String(wFile?.value || "").trim()) {
      alert("Select an image/video from Inputs or Outputs (or click Load) before opening the Mask Editor.");
      return;
    }
    openPrecisionMaskEditor({
      nodeId: node.id ?? 0,
      wired,
      sourceMode: String(wSource?.value || "input folder"),
      mediaFile: String(wFile?.value || ""),
      frameCount: meta.frameCount,
      initialFrame: Math.round(Number(wFrame?.value ?? 0)),
      maskFile: String(wMaskFile?.value || ""),
      videoMode: String(wVideoMode?.value || "single_seed_frame"),
      keyframeMasks: getKfMap(),
      excludeMasks: getExcMap(),
      emptyFrames: String(wEmptyFrames?.value || ""),
      trackObjectIds: String(wTrackObjIds?.value || ""),
      trackNewPrompt: String(wTrackPrompt?.value || ""),
      excludePrompt: String(wExcPrompt?.value || ""),
      excludeMode: String(wExcMode?.value || "track_distractor_safe"),
      trackDetThreshold: Number(wTrackThresh?.value ?? 0.45),
      maxObjects: Number(wMaxObj?.value ?? 12),
      detectInterval: Number(wDetInt?.value ?? 2),
      maskCombineMode: String(wCombine?.value || "replace_with_painted"),
      polishConfig: {
        edgeRefine: String(wRefine?.value || "smooth_edges"),
        secBinarize: Boolean(wBin?.value),
        threshold: Number(wThresh?.value ?? 0.5),
        minIslandArea: Number(wIsland?.value ?? 64),
        fillPinholesPx: Number(wPinhole?.value ?? 32),
        edgeGrowPx: Number(wGrow?.value ?? 0),
        featherPx: Number(wFeather?.value ?? 0),
      },
      birefnetModel: String(wBirefModel?.value || "auto"),
      initialTrackObjects: meta.trackedObjects,
      onRefreshVideo: queueInputVideoRefresh,
      onSave: ({
        maskFile,
        keyframeMasks,
        excludeMasks,
        emptyFrames,
        excludeMode,
        videoMode,
        trackObjectIds,
        trackNewPrompt: savedTrackPrompt,
        excludePrompt: savedExcPrompt,
        trackedObjects,
        frameIndex,
      }) => {
        setWidgetValue(node, wFrame, frameIndex);
        if (typeof videoMode === "string" && (videoMode === "single_seed_frame" || videoMode === "sam3_track_video")) {
          setWidgetValue(node, wVideoMode, videoMode);
        }
        if (typeof savedTrackPrompt === "string") {
          setWidgetValue(node, wTrackPrompt, savedTrackPrompt);
        }
        if (typeof savedExcPrompt === "string") {
          setWidgetValue(node, wExcPrompt, savedExcPrompt);
        }
        if (keyframeMasks && typeof keyframeMasks === "object") {
          setKfMap(keyframeMasks);
        } else {
          setWidgetValue(node, wMaskFile, maskFile);
        }
        if (excludeMasks && typeof excludeMasks === "object") {
          setExcMap(excludeMasks);
        }
        if (typeof emptyFrames === "string") {
          setWidgetValue(node, wEmptyFrames, emptyFrames);
        }
        if (typeof excludeMode === "string") {
          setWidgetValue(node, wExcMode, excludeMode);
        }
        if (typeof trackObjectIds === "string") {
          setWidgetValue(node, wTrackObjIds, trackObjectIds);
        }
        if (Array.isArray(trackedObjects) && trackedObjects.length) {
          meta.trackedObjects = trackedObjects;
          meta.excDrawerOpen = true;
        }
        syncUI();
        applyCardHeight();
        refreshPreviewCanvas();
      },
    });
  }

  const syncUI = () => {
    sanitizeWidgets(node, NODE_DEFAULTS);
    syncWiredOutputsWidget(node);
    const wired = isImagesWired();
    wiredBanner.style.display = wired ? "flex" : "none";
    wiredStatusLeft.classList.toggle("err", Boolean(meta.refreshErr));
    if (meta.refreshing) {
      wiredStatusLeft.textContent = `⏳ ${meta.refreshMsg || "Queuing input video…"}`;
    } else if (meta.refreshMsg) {
      wiredStatusLeft.textContent = meta.refreshMsg;
    } else if (meta.wiredCached) {
      wiredStatusLeft.textContent = `● Wired · ${meta.frameCount}f (${meta.width}×${meta.height})`;
    } else {
      wiredStatusLeft.textContent = "● Wired Input · Not cached";
    }
    btnWiredRefresh.disabled = Boolean(meta.refreshing);
    btnWiredRefresh.textContent = meta.refreshing ? "⏳ Queuing…" : "↻ Refresh";
    prevHint.textContent = wired && !meta.wiredCached ? "Click ↻ Refresh to Load Video" : "Click to Edit Mask";
    seg.classList.toggle("fme-dim", wired);
    fileRow.classList.toggle("fme-dim", wired);

    const sm = String(wSource?.value || "input folder");
    bIn.classList.toggle("on", sm === "input folder");
    bOut.classList.toggle("on", sm === "output folder");

    const curIdx = Math.round(Number(wFrame?.value ?? 0));
    sFrame.render(curIdx);
    updateMetaLine();

    const vm = String(wVideoMode?.value || "single_seed_frame");
    const isTrack = vm === "sam3_track_video";
    vidModeBtns.forEach(({ val, btn }) => btn.classList.toggle("on", vm === val));
    trackOptBox.classList.toggle("hidden", !isTrack);
    btnClearMask.textContent = isTrack ? "Clear Masks" : "Clear Mask";

    // Render clickable Keyframe, Empty Break & Exclude Chips ONLY in Video Track mode
    const kfMap = getKfMap();
    const excMap = getExcMap();
    const empSet = parseEmptyFramesStr(wEmptyFrames?.value, Math.max(0, meta.frameCount - 1));
    const kfNums = Object.keys(kfMap).map((k) => parseInt(k, 10)).sort((a, b) => a - b);
    const excNums = Object.keys(excMap).map((k) => parseInt(k, 10)).sort((a, b) => a - b);
    const empNums = Array.from(empSet).sort((a, b) => a - b);
    cardKfRow.innerHTML = "";
    if (isTrack && kfNums.length + excNums.length + empNums.length > 0) {
      cardKfRow.style.display = "flex";
      const lbl = document.createElement("span");
      lbl.className = "fme-label";
      lbl.textContent = "KF:";
      cardKfRow.appendChild(lbl);

      kfNums.forEach((fi) => {
        const chip = document.createElement("span");
        chip.className = "fme-kf-chip" + (fi === curIdx ? " active" : "");
        chip.title = `Jump card preview to Include (+) Keyframe F${fi}`;
        const t = document.createElement("span"); t.textContent = `F${fi}`;
        const x = document.createElement("span"); x.className = "x"; x.textContent = "×";
        chip.addEventListener("pointerdown", (e) => e.stopPropagation());
        x.onclick = (e) => {
          e.stopPropagation();
          const nextMap = getKfMap(); delete nextMap[String(fi)]; setKfMap(nextMap);
          setWidgetValue(node, wTrackObjIds, "");
          syncUI(); applyCardHeight(); refreshPreviewCanvas();
        };
        chip.onclick = (e) => {
          e.stopPropagation();
          setWidgetValue(node, wFrame, fi); syncUI(); refreshPreviewCanvas();
        };
        chip.append(t, x);
        cardKfRow.appendChild(chip);
      });

      empNums.forEach((fi) => {
        const chip = document.createElement("span");
        chip.className = "fme-kf-chip empty" + (fi === curIdx ? " active" : "");
        chip.title = `Empty Stop Barrier at F${fi} — click to jump, × to remove`;
        const t = document.createElement("span"); t.textContent = `⛔ F${fi}`;
        const x = document.createElement("span"); x.className = "x"; x.textContent = "×";
        chip.addEventListener("pointerdown", (e) => e.stopPropagation());
        x.onclick = (e) => {
          e.stopPropagation();
          const nextSet = parseEmptyFramesStr(wEmptyFrames?.value, Math.max(0, meta.frameCount - 1));
          nextSet.delete(fi);
          setWidgetValue(node, wEmptyFrames, formatEmptyFramesSet(nextSet));
          syncUI(); applyCardHeight();
        };
        chip.onclick = (e) => {
          e.stopPropagation();
          setWidgetValue(node, wFrame, fi); syncUI(); refreshPreviewCanvas();
        };
        chip.append(t, x);
        cardKfRow.appendChild(chip);
      });

      excNums.forEach((fi) => {
        const chip = document.createElement("span");
        chip.className = "fme-kf-chip exc" + (fi === curIdx ? " active" : "");
        chip.title = `Exclude (−) Distractor Keyframe at F${fi} — click to jump, × to remove`;
        const t = document.createElement("span"); t.textContent = `− F${fi}`;
        const x = document.createElement("span"); x.className = "x"; x.textContent = "×";
        chip.addEventListener("pointerdown", (e) => e.stopPropagation());
        x.onclick = (e) => {
          e.stopPropagation();
          const nextMap = getExcMap(); delete nextMap[String(fi)]; setExcMap(nextMap);
          syncUI(); applyCardHeight(); refreshPreviewCanvas();
        };
        chip.onclick = (e) => {
          e.stopPropagation();
          setWidgetValue(node, wFrame, fi); syncUI(); refreshPreviewCanvas();
        };
        chip.append(t, x);
        cardKfRow.appendChild(chip);
      });
    } else {
      cardKfRow.style.display = "none";
    }

    if (document.activeElement !== inpTrackPrompt) {
      inpTrackPrompt.value = String(wTrackPrompt?.value ?? "");
    }
    if (document.activeElement !== inpExcPrompt) {
      inpExcPrompt.value = String(wExcPrompt?.value ?? "");
    }
    const emVal = String(wExcMode?.value || "track_distractor_safe");
    excModeBtns.forEach(({ val, btn }) => btn.classList.toggle("active", emVal === val));
    sMaxObj.render(Number(wMaxObj?.value ?? 12));
    sDetInt.render(Number(wDetInt?.value ?? 2));
    sTrackThr.render(Number(wTrackThresh?.value ?? 0.45));

    // Collapsible Exclude & Object IDs sub-section state
    excDrawerBody.classList.toggle("hidden", !meta.excDrawerOpen);
    excDrawerTitle.textContent = meta.excDrawerOpen
      ? "▾ Exclude Distractors & Object IDs"
      : "▸ Exclude Distractors & Object IDs";
    const excMetaParts = [];
    if (meta.trackedObjects.length > 0) excMetaParts.push(`${meta.trackedObjects.length} IDs`);
    if (excNums.length > 0) excMetaParts.push(`−${excNums.length} KF`);
    if (String(wExcPrompt?.value || "").trim()) excMetaParts.push("Prompt");
    excDrawerMeta.textContent = excMetaParts.length ? excMetaParts.join(" · ") : "Optional";

    // Render Clickable Color-Coded Multi-Object ID Pills on Card (zero SAM 3 re-run!)
    cardObjRow.innerHTML = "";
    if (isTrack && meta.trackedObjects.length > 0) {
      cardObjRow.style.display = "flex";
      const idLbl = document.createElement("span");
      idLbl.className = "fme-label";
      idLbl.textContent = "IDs:";
      cardObjRow.appendChild(idLbl);
      const selSet = parseIdFilterStr(wTrackObjIds?.value, meta.trackedObjects);
      meta.trackedObjects.forEach((o) => {
        const oid = Number(o.id);
        const on = selSet.has(oid);
        const pill = document.createElement("span");
        pill.className = "fme-obj-pill" + (on ? "" : " off");
        pill.title = `Toggle ID ${oid} (${o.label}, ${o.frame_hits}f) — instant cache filter, zero SAM 3 re-run!`;
        const dot = document.createElement("span");
        dot.className = "odot";
        dot.style.background = ID_PALETTE_HEX[oid % ID_PALETTE_HEX.length];
        const txt = document.createElement("span");
        txt.textContent = `ID ${oid}`;
        pill.addEventListener("pointerdown", (e) => e.stopPropagation());
        pill.onclick = (e) => {
          e.stopPropagation();
          const nextSet = parseIdFilterStr(wTrackObjIds?.value, meta.trackedObjects);
          if (nextSet.has(oid)) nextSet.delete(oid);
          else nextSet.add(oid);
          setWidgetValue(node, wTrackObjIds, formatIdFilterSet(nextSet, meta.trackedObjects));
          syncUI();
        };
        pill.append(dot, txt);
        cardObjRow.appendChild(pill);
      });
    } else {
      cardObjRow.style.display = "none";
    }

    const cm = String(wCombine?.value || "replace_with_painted");
    combBtns.forEach(({ val, btn }) => btn.classList.toggle("active", cm === val));
    const rm = String(wRefine?.value || "smooth_edges");
    refBtns.forEach(({ val, btn }) => btn.classList.toggle("active", rm === val));

    cBin.classList.toggle("on", Boolean(wBin?.value));
    cInv.classList.toggle("on", Boolean(wInvert?.value));
    cFill.classList.toggle("on", String(wPaintArea?.value) === "fill");
    cFreeVram.classList.toggle("on", Boolean(wFreeVram?.value));

    sThresh.render(Number(wThresh?.value ?? 0.5));
    sIsland.render(Number(wIsland?.value ?? 64));
    sPin.render(Number(wPinhole?.value ?? 32));
    sGrow.render(Number(wGrow?.value ?? 0));
    sFeather.render(Number(wFeather?.value ?? 0));
    sTempSmooth.render(Number(wTempSmooth?.value ?? 0));
    sTempSmooth.el.style.display = isTrack ? "" : "none";
    gFeatherTemp.style.gridTemplateColumns = isTrack ? "1fr 1fr" : "1fr";
    ovSel.value = String(wOverlay?.value || "red_tint");
    bgSel.value = String(wBirefModel?.value || "auto");

    const arrow = meta.drawerOpen ? "▾" : "▸";
    drawerTitle.textContent = isTrack
      ? `${arrow} MASK POLISH & ANTI-FLICKER`
      : `${arrow} MASK POLISH (SEED)`;
    const binTag = Boolean(wBin?.value) ? "SeC >0.5" : "Soft";
    const tVal = Math.round(Number(wTempSmooth?.value ?? 0));
    const modeTag = isTrack
      ? (kfNums.length > 1 ? `Track (${kfNums.length} KF)` : "Track")
      : "Seed";
    drawerStatus.textContent = `${modeTag} · ${binTag}${isTrack && tVal > 0 ? ` · Smooth ${tVal}f` : ""}`;
  };

  const onExecuted = (msg) => {
    const info = msg?.fme_state?.[0];
    if (!info) return;
    meta.frameCount = Math.max(1, Number(info.frame_count || 1));
    meta.width = Number(info.width || 0);
    meta.height = Number(info.height || 0);
    meta.wiredCached = Boolean(info.has_wired);
    if (Array.isArray(info.objects)) {
      meta.trackedObjects = info.objects;
      if (info.objects.length > 0) meta.excDrawerOpen = true;
    }
    syncUI();
    applyCardHeight();
    refreshPreviewCanvas();
  };

  // Sync cached tracked objects from backend if node already ran before page reload
  api.fetchApi(`/frame_mask_editor/ai_status?node_id=${encodeURIComponent(String(node.id ?? 0))}`)
    .then((r) => r.json())
    .then((d) => {
      if (d?.has_track_cache && Array.isArray(d.track_objects) && d.track_objects.length) {
        meta.trackedObjects = d.track_objects;
        meta.excDrawerOpen = true;
        syncUI();
        applyCardHeight();
      }
    })
    .catch(() => {});

  const ensureMinCardHeight = () => {
    const needH = computeTargetHeight();
    const curW = Math.max(node.size?.[0] || 372, 372);
    const curH = node.size?.[1] || 0;
    if (curH < needH) {
      node.setSize([curW, needH]);
      node.setDirtyCanvas(true, true);
    }
  };

  // Initial load
  refreshMediaList().then(() => fetchMediaInfoAndPreview());

  return { root, syncUI, onExecuted, fetchMediaInfoAndPreview, ensureMinCardHeight, minHeight: 420 };
}

// ---------------------------------------------------------------------------
// Register ComfyUI Extension
// ---------------------------------------------------------------------------
app.registerExtension({
  name: "FrameMaskEditor.AusBossUI",

  setup() {
    // Refresh hidden `wired_outputs` right before every queue so muting/unmuting
    // downstream preview nodes or toggling Set/Get links always stays cache-coherent.
    if (typeof app.graphToPrompt === "function" && !app._fmeWrappedGraphToPrompt) {
      app._fmeWrappedGraphToPrompt = true;
      const origGraphToPrompt = app.graphToPrompt.bind(app);
      app.graphToPrompt = async function (...args) {
        try {
          const nodes = app.graph?._nodes || app.graph?.nodes || [];
          for (const n of nodes) {
            if (n && (n.type === "FrameMaskEditor" || n.comfyClass === "FrameMaskEditor")) {
              syncWiredOutputsWidget(n);
            }
          }
        } catch (err) {
          console.warn("[FrameMaskEditor] Pre-prompt wired_outputs sync skipped:", err);
        }
        return origGraphToPrompt(...args);
      };
    }
  },

  async beforeRegisterNodeDef(nodeType, nodeData) {
    if (nodeData.name !== "FrameMaskEditor") return;

    const origCreated = nodeType.prototype.onNodeCreated;
    nodeType.prototype.onNodeCreated = function () {
      const res = origCreated?.apply(this, arguments);
      ensureStyles();
      this.color = "#14424d";
      this.bgcolor = "#161f21";

      const panel = buildFrameMaskPanel(this);
      this._fmePanel = panel;

      this.addDOMWidget("fme_ausboss_panel", "custom", panel.root, {
        serialize: false,
        hideOnZoom: false,
        getMinHeight: () => panel.minHeight,
      });

      panel.syncUI();
      this.setSize([372, 558]);
      return res;
    };

    const origConfigure = nodeType.prototype.onConfigure;
    nodeType.prototype.onConfigure = function () {
      const res = origConfigure?.apply(this, arguments);
      this.color = "#14424d";
      this.bgcolor = "#161f21";
      this._fmePanel?.syncUI();
      this._fmePanel?.ensureMinCardHeight?.();
      this._fmePanel?.fetchMediaInfoAndPreview();
      return res;
    };

    const origConn = nodeType.prototype.onConnectionsChange;
    nodeType.prototype.onConnectionsChange = function () {
      const res = origConn?.apply(this, arguments);
      this._fmePanel?.syncUI();
      this._fmePanel?.fetchMediaInfoAndPreview();
      return res;
    };

    const origExec = nodeType.prototype.onExecuted;
    nodeType.prototype.onExecuted = function (message) {
      const res = origExec?.apply(this, arguments);
      this._fmePanel?.onExecuted(message);
      return res;
    };
  },
});
