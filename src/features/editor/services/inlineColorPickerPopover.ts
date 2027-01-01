import { getCodeMirrorTooltipPortal } from "../../../shared/utils/cmTooltipPortal";
import {
  formatHsvaColor,
  hex6ToHsva,
  hsvaToCssPreview,
  parseColorTextToHsva,
  type CssColorMatch,
  type HsvaColor,
} from "./cssColorParser";

export type EditableColorFormat = "hex" | "rgb" | "hsl";

export interface OpenColorPickerOptions {
  anchorEl: HTMLElement;
  color: CssColorMatch;
  /** Called continuously while dragging/editing so the editor & live preview update in sync. */
  onChange: (nextColorText: string) => void;
  /** Optional hook called when the popover closes (for cleanup/focus restore). */
  onClose?: () => void;
}

interface ActivePopoverController {
  close: () => void;
}

interface EyeDropperResult {
  sRGBHex: string;
}

interface EyeDropperInstance {
  open: () => Promise<EyeDropperResult>;
}

type EyeDropperConstructor = new () => EyeDropperInstance;

let activeController: ActivePopoverController | null = null;
let stylesInjected = false;

const POPOVER_WIDTH = 236;
const POPOVER_GAP = 6;
const POPOVER_ESTIMATED_HEIGHT = 250;

function ensurePopoverStyles(): void {
  if (stylesInjected || typeof document === "undefined") return;
  stylesInjected = true;

  const style = document.createElement("style");
  style.id = "scripta-color-picker-styles";
  style.textContent = `
.sc-cp-popover {
  position: fixed;
  width: ${POPOVER_WIDTH}px;
  padding: 10px;
  border-radius: 8px;
  background: var(--bg-surface);
  border: 1px solid var(--border-color);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.35), 0 2px 6px rgba(0, 0, 0, 0.2);
  color: var(--text-main);
  font-family: var(--font-sans, system-ui, -apple-system, sans-serif);
  font-size: 12px;
  user-select: none;
  box-sizing: border-box;
  pointer-events: auto;
}
.sc-cp-sv {
  position: relative;
  width: 100%;
  height: 132px;
  border-radius: 5px;
  border: 1px solid var(--border-subtle, var(--border-color));
  cursor: crosshair;
  touch-action: none;
  overflow: hidden;
}
.sc-cp-sv-white {
  position: absolute;
  inset: 0;
  background: linear-gradient(to right, #fff, rgba(255, 255, 255, 0));
}
.sc-cp-sv-black {
  position: absolute;
  inset: 0;
  background: linear-gradient(to top, #000, rgba(0, 0, 0, 0));
}
.sc-cp-sv-thumb {
  position: absolute;
  width: 12px;
  height: 12px;
  border-radius: 999px;
  border: 2px solid #fff;
  box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.45), 0 1px 3px rgba(0, 0, 0, 0.4);
  transform: translate(-50%, -50%);
  pointer-events: none;
}
.sc-cp-sliders-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 10px;
}
.sc-cp-preview {
  width: 28px;
  height: 28px;
  border-radius: 5px;
  border: 1px solid var(--border-color);
  overflow: hidden;
  position: relative;
  flex-shrink: 0;
  background-color: #fff;
  background-image:
    linear-gradient(45deg, #cbd5e1 25%, transparent 25%),
    linear-gradient(-45deg, #cbd5e1 25%, transparent 25%),
    linear-gradient(45deg, transparent 75%, #cbd5e1 75%),
    linear-gradient(-45deg, transparent 75%, #cbd5e1 75%);
  background-size: 8px 8px;
  background-position: 0 0, 0 4px, 4px -4px, -4px 0;
}
.sc-cp-preview-fill {
  position: absolute;
  inset: 0;
}
.sc-cp-sliders {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}
.sc-cp-track {
  position: relative;
  height: 10px;
  border-radius: 999px;
  border: 1px solid rgba(128, 128, 128, 0.25);
  cursor: pointer;
  touch-action: none;
}
.sc-cp-hue-track {
  background: linear-gradient(
    to right,
    #ff0000 0%,
    #ffff00 17%,
    #00ff00 33%,
    #00ffff 50%,
    #0000ff 67%,
    #ff00ff 83%,
    #ff0000 100%
  );
}
.sc-cp-alpha-track {
  overflow: visible;
  background-color: #fff;
  background-image:
    linear-gradient(45deg, #cbd5e1 25%, transparent 25%),
    linear-gradient(-45deg, #cbd5e1 25%, transparent 25%),
    linear-gradient(45deg, transparent 75%, #cbd5e1 75%),
    linear-gradient(-45deg, transparent 75%, #cbd5e1 75%);
  background-size: 6px 6px;
  background-position: 0 0, 0 3px, 3px -3px, -3px 0;
}
.sc-cp-alpha-gradient {
  position: absolute;
  inset: 0;
  border-radius: 999px;
  pointer-events: none;
}
.sc-cp-slider-thumb {
  position: absolute;
  top: 50%;
  width: 12px;
  height: 12px;
  border-radius: 999px;
  background: #fff;
  border: 1px solid rgba(0, 0, 0, 0.35);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.35);
  transform: translate(-50%, -50%);
  pointer-events: none;
}
.sc-cp-footer {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 10px;
}
.sc-cp-input {
  flex: 1;
  min-width: 0;
  height: 26px;
  padding: 0 7px;
  border-radius: 4px;
  border: 1px solid var(--border-color);
  background: var(--bg-surface-elevated, var(--bg-app));
  color: var(--text-main);
  font-family: var(--font-mono, monospace);
  font-size: 11px;
  outline: none;
  box-sizing: border-box;
}
.sc-cp-input:focus {
  border-color: var(--accent);
}
.sc-cp-btn {
  height: 26px;
  padding: 0 7px;
  border-radius: 4px;
  border: 1px solid var(--border-color);
  background: var(--bg-surface-elevated, var(--bg-app));
  color: var(--text-muted);
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.04em;
  cursor: pointer;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.sc-cp-btn:hover {
  color: var(--text-highlight, var(--text-main));
  border-color: var(--accent);
}
.sc-cp-formats {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 4px;
  margin-top: 8px;
}
.sc-cp-format-btn {
  height: 22px;
  border-radius: 4px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--text-muted);
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.04em;
  cursor: pointer;
}
.sc-cp-format-btn:hover {
  color: var(--text-main);
  background: var(--bg-tab-hover, rgba(128, 128, 128, 0.12));
}
.sc-cp-format-btn[data-active="true"] {
  color: var(--accent);
  border-color: var(--border-color);
  background: var(--bg-surface-elevated, var(--bg-app));
}
`;
  document.head.appendChild(style);
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function positionPopover(popover: HTMLElement, anchorEl: HTMLElement): void {
  const rect = anchorEl.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const actualHeight = popover.offsetHeight || POPOVER_ESTIMATED_HEIGHT;

  let left = rect.left;
  if (left + POPOVER_WIDTH > vw - 8) {
    left = vw - POPOVER_WIDTH - 8;
  }
  left = Math.max(8, left);

  const spaceBelow = vh - rect.bottom - POPOVER_GAP;
  const top =
    spaceBelow >= actualHeight || rect.top < actualHeight + POPOVER_GAP
      ? Math.min(vh - actualHeight - 8, rect.bottom + POPOVER_GAP)
      : Math.max(8, rect.top - actualHeight - POPOVER_GAP);

  popover.style.left = `${Math.round(left)}px`;
  popover.style.top = `${Math.round(top)}px`;
}

function bindDrag(
  el: HTMLElement,
  onMove: (nx: number, ny: number) => void,
): void {
  const updateFromEvent = (e: PointerEvent) => {
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = clamp01((e.clientX - rect.left) / rect.width);
    const ny = clamp01((e.clientY - rect.top) / rect.height);
    onMove(nx, ny);
  };

  el.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    e.stopPropagation();
    el.setPointerCapture(e.pointerId);
    updateFromEvent(e);
  });

  el.addEventListener("pointermove", (e) => {
    if (!el.hasPointerCapture(e.pointerId)) return;
    updateFromEvent(e);
  });

  const endDrag = (e: PointerEvent) => {
    if (el.hasPointerCapture(e.pointerId)) {
      try {
        el.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if already released
      }
    }
  };

  el.addEventListener("pointerup", endDrag);
  el.addEventListener("pointercancel", endDrag);
}

function getEyeDropperCtor(): EyeDropperConstructor | null {
  if (typeof window === "undefined") return null;
  const maybe = (window as unknown as { EyeDropper?: EyeDropperConstructor })
    .EyeDropper;
  return typeof maybe === "function" ? maybe : null;
}

export function closeActiveColorPicker(): void {
  activeController?.close();
}

/**
 * Opens a consistent, OS/browser-independent Scripta color picker popover
 * anchored to `anchorEl`. Mounted inside `getCodeMirrorTooltipPortal("workspace")`.
 */
export function openInlineColorPicker({
  anchorEl,
  color,
  onChange,
  onClose,
}: OpenColorPickerOptions): ActivePopoverController {
  closeActiveColorPicker();
  ensurePopoverStyles();

  const initialFormat: EditableColorFormat =
    color.format === "rgb" || color.format === "hsl" ? color.format : "hex";
  let format: EditableColorFormat = initialFormat;
  const spaceSeparated = Boolean(color.meta?.spaceSeparated);
  let hsva: HsvaColor = color.hex6
    ? hex6ToHsva(color.hex6, color.alpha)
    : { h: 160, s: 0.9, v: 0.72, a: 1 };

  const portal = getCodeMirrorTooltipPortal("workspace");
  // Wrap in a host node because #cm-tooltip-portal > * resets direct children to 0x0.
  const host = document.createElement("div");
  const popover = document.createElement("div");
  popover.className = "sc-cp-popover";
  popover.setAttribute("role", "dialog");
  popover.setAttribute("aria-label", "Color picker");
  popover.addEventListener("pointerdown", (e) => e.stopPropagation());

  // 2D Saturation / Value plane
  const svPlane = document.createElement("div");
  svPlane.className = "sc-cp-sv";
  const svWhite = document.createElement("div");
  svWhite.className = "sc-cp-sv-white";
  const svBlack = document.createElement("div");
  svBlack.className = "sc-cp-sv-black";
  const svThumb = document.createElement("div");
  svThumb.className = "sc-cp-sv-thumb";
  svPlane.append(svWhite, svBlack, svThumb);

  // Preview + Sliders row
  const slidersRow = document.createElement("div");
  slidersRow.className = "sc-cp-sliders-row";

  const preview = document.createElement("div");
  preview.className = "sc-cp-preview";
  const previewFill = document.createElement("div");
  previewFill.className = "sc-cp-preview-fill";
  preview.appendChild(previewFill);

  const slidersCol = document.createElement("div");
  slidersCol.className = "sc-cp-sliders";

  const hueTrack = document.createElement("div");
  hueTrack.className = "sc-cp-track sc-cp-hue-track";
  const hueThumb = document.createElement("div");
  hueThumb.className = "sc-cp-slider-thumb";
  hueTrack.appendChild(hueThumb);

  const alphaTrack = document.createElement("div");
  alphaTrack.className = "sc-cp-track sc-cp-alpha-track";
  const alphaGradient = document.createElement("div");
  alphaGradient.className = "sc-cp-alpha-gradient";
  const alphaThumb = document.createElement("div");
  alphaThumb.className = "sc-cp-slider-thumb";
  alphaTrack.append(alphaGradient, alphaThumb);

  slidersCol.append(hueTrack, alphaTrack);
  slidersRow.append(preview, slidersCol);

  // Footer: text input + optional EyeDropper
  const footer = document.createElement("div");
  footer.className = "sc-cp-footer";

  const input = document.createElement("input");
  input.type = "text";
  input.className = "sc-cp-input";
  input.spellcheck = false;
  input.setAttribute("aria-label", "Color value");
  footer.appendChild(input);

  const EyeDropperCtor = getEyeDropperCtor();
  if (EyeDropperCtor) {
    const eyeBtn = document.createElement("button");
    eyeBtn.type = "button";
    eyeBtn.className = "sc-cp-btn";
    eyeBtn.title = "Pick color from screen";
    eyeBtn.setAttribute("aria-label", "Pick color from screen");
    eyeBtn.textContent = "◉";
    eyeBtn.addEventListener("click", () => {
      const dropper = new EyeDropperCtor();
      dropper
        .open()
        .then((res) => {
          hsva = hex6ToHsva(res.sRGBHex, hsva.a);
          syncUI(true);
        })
        .catch(() => {
          // User cancelled EyeDropper
        });
    });
    footer.appendChild(eyeBtn);
  }

  // Format selector tabs (HEX / RGB / HSL)
  const formatsRow = document.createElement("div");
  formatsRow.className = "sc-cp-formats";
  const formatButtons: Record<EditableColorFormat, HTMLButtonElement> = {
    hex: document.createElement("button"),
    rgb: document.createElement("button"),
    hsl: document.createElement("button"),
  };

  for (const fmt of ["hex", "rgb", "hsl"] as const) {
    const btn = formatButtons[fmt];
    btn.type = "button";
    btn.className = "sc-cp-format-btn";
    btn.textContent = fmt.toUpperCase();
    btn.addEventListener("click", () => {
      if (format === fmt) return;
      format = fmt;
      syncUI(true);
    });
    formatsRow.appendChild(btn);
  }

  popover.append(svPlane, slidersRow, footer, formatsRow);
  host.appendChild(popover);
  portal.appendChild(host);

  const syncUI = (emitChange: boolean, updateInputText = true) => {
    const opaqueCss = hsvaToCssPreview({ ...hsva, a: 1 });
    const currentCss = hsvaToCssPreview(hsva);
    const formatted = formatHsvaColor(hsva, format, spaceSeparated);

    svPlane.style.backgroundColor = `hsl(${Math.round(hsva.h)}, 100%, 50%)`;
    svThumb.style.left = `${hsva.s * 100}%`;
    svThumb.style.top = `${(1 - hsva.v) * 100}%`;
    svThumb.style.backgroundColor = opaqueCss;

    hueThumb.style.left = `${(hsva.h / 360) * 100}%`;
    alphaGradient.style.background = `linear-gradient(to right, rgba(0, 0, 0, 0), ${opaqueCss})`;
    alphaThumb.style.left = `${hsva.a * 100}%`;
    previewFill.style.backgroundColor = currentCss;

    if (updateInputText) {
      input.value = formatted;
    }

    for (const fmt of ["hex", "rgb", "hsl"] as const) {
      formatButtons[fmt].dataset.active = String(format === fmt);
    }

    if (emitChange) {
      onChange(formatted);
    }
  };

  bindDrag(svPlane, (nx, ny) => {
    hsva = { ...hsva, s: nx, v: 1 - ny };
    syncUI(true);
  });

  bindDrag(hueTrack, (nx) => {
    hsva = { ...hsva, h: Math.min(359.99, nx * 360) };
    syncUI(true);
  });

  bindDrag(alphaTrack, (nx) => {
    hsva = { ...hsva, a: Number(nx.toFixed(2)) };
    syncUI(true);
  });

  const commitInputText = () => {
    const parsed = parseColorTextToHsva(input.value);
    if (!parsed) {
      input.value = formatHsvaColor(hsva, format, spaceSeparated);
      return;
    }
    hsva = parsed;
    syncUI(true, false);
  };

  input.addEventListener("keydown", (e) => {
    e.stopPropagation();
    if (e.key === "Enter") {
      e.preventDefault();
      commitInputText();
      close();
    } else if (e.key === "Escape") {
      e.preventDefault();
      close();
    }
  });
  input.addEventListener("blur", commitInputText);

  syncUI(false);
  positionPopover(popover, anchorEl);

  let closed = false;
  const handleOutsidePointerDown = (e: PointerEvent) => {
    if (popover.contains(e.target as Node) || anchorEl.contains(e.target as Node)) {
      return;
    }
    close();
  };
  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      close();
    }
  };
  const handleResize = () => positionPopover(popover, anchorEl);

  const close = () => {
    if (closed) return;
    closed = true;
    document.removeEventListener("pointerdown", handleOutsidePointerDown, true);
    document.removeEventListener("keydown", handleKeyDown, true);
    window.removeEventListener("resize", handleResize);
    popover.remove();
    host.remove();
    if (activeController === controller) {
      activeController = null;
    }
    onClose?.();
  };

  const controller: ActivePopoverController = { close };
  activeController = controller;

  // Defer listener registration by a tick so the opening click doesn't close immediately.
  queueMicrotask(() => {
    if (closed) return;
    document.addEventListener("pointerdown", handleOutsidePointerDown, true);
    document.addEventListener("keydown", handleKeyDown, true);
    window.addEventListener("resize", handleResize);
  });

  return controller;
}
