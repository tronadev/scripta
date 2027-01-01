export type CssColorFormat = "hex" | "rgb" | "hsl" | "modern";

export interface HsvaColor {
  /** Hue in [0, 360). */
  h: number;
  /** Saturation in [0, 1]. */
  s: number;
  /** Value/Brightness in [0, 1]. */
  v: number;
  /** Alpha in [0, 1]. */
  a: number;
}

export interface CssColorMatch {
  from: number;
  to: number;
  raw: string;
  cssColor: string;
  /** Normalized #rrggbb value. */
  hex6: string | null;
  /** Normalized alpha in [0, 1]. */
  alpha: number;
  format: CssColorFormat;
  /** Preserves original formatting metadata when updating via picker. */
  meta?: {
    hasAlpha: boolean;
    fnName?: string;
    spaceSeparated?: boolean;
    alphaAsPercent?: boolean;
    rawAlpha?: string;
  };
}

// Match hex colors with strict identifier boundaries or functional color tokens.
// Rejects selectors like `#card-header` or invalid lengths like `#12345`.
const COLOR_TOKEN_RE =
  /(?<![a-zA-Z0-9_-])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{4}|[0-9a-fA-F]{3})(?![a-zA-Z0-9_-])|\b(?:rgba?|hsla?|hwb|oklab|oklch|lab|lch)\([^()]*\)/gi;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function toHexByte(n: number): string {
  return clamp(Math.round(n), 0, 255).toString(16).padStart(2, "0");
}

function rgbToHex6(r: number, g: number, b: number): string {
  return `#${toHexByte(r)}${toHexByte(g)}${toHexByte(b)}`;
}

function hex6ToRgb(hex6: string): [number, number, number] {
  const clean = hex6.replace(/^#/, "");
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function hslToRgb(h: number, sPct: number, lPct: number): [number, number, number] {
  const hNorm = ((h % 360) + 360) % 360;
  const s = clamp(sPct, 0, 100) / 100;
  const l = clamp(lPct, 0, 100) / 100;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((hNorm / 60) % 2) - 1));
  const m = l - c / 2;

  let r1 = 0;
  let g1 = 0;
  let b1 = 0;
  if (hNorm < 60) [r1, g1, b1] = [c, x, 0];
  else if (hNorm < 120) [r1, g1, b1] = [x, c, 0];
  else if (hNorm < 180) [r1, g1, b1] = [0, c, x];
  else if (hNorm < 240) [r1, g1, b1] = [0, x, c];
  else if (hNorm < 300) [r1, g1, b1] = [x, 0, c];
  else [r1, g1, b1] = [c, 0, x];

  return [(r1 + m) * 255, (g1 + m) * 255, (b1 + m) * 255];
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const r1 = clamp(r, 0, 255) / 255;
  const g1 = clamp(g, 0, 255) / 255;
  const b1 = clamp(b, 0, 255) / 255;
  const max = Math.max(r1, g1, b1);
  const min = Math.min(r1, g1, b1);
  const d = max - min;
  const l = (max + min) / 2;

  if (d === 0) return [0, 0, Math.round(l * 100)];

  const s = d / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (max === r1) h = ((g1 - b1) / d) % 6;
  else if (max === g1) h = (b1 - r1) / d + 2;
  else h = (r1 - g1) / d + 4;

  const hDeg = ((Math.round(h * 60) % 360) + 360) % 360;
  return [hDeg, Math.round(s * 100), Math.round(l * 100)];
}

function parseAlpha(token: string | undefined): {
  alpha: number;
  isPercent: boolean;
} {
  if (!token) return { alpha: 1, isPercent: false };
  const trimmed = token.trim();
  if (trimmed.endsWith("%")) {
    const val = parseFloat(trimmed.slice(0, -1));
    return {
      alpha: Number.isFinite(val) ? clamp(val / 100, 0, 1) : 1,
      isPercent: true,
    };
  }
  const val = parseFloat(trimmed);
  return { alpha: Number.isFinite(val) ? clamp(val, 0, 1) : 1, isPercent: false };
}

function parseRgbChannel(token: string): number | null {
  const trimmed = token.trim();
  if (trimmed.endsWith("%")) {
    const val = parseFloat(trimmed.slice(0, -1));
    return Number.isFinite(val) ? clamp((val / 100) * 255, 0, 255) : null;
  }
  const val = parseFloat(trimmed);
  return Number.isFinite(val) ? clamp(val, 0, 255) : null;
}

function parseHue(token: string): number | null {
  const match = token.trim().match(/^(-?\d*\.?\d+)(deg|rad|grad|turn)?$/i);
  if (!match) return null;
  const num = parseFloat(match[1]);
  if (!Number.isFinite(num)) return null;
  const unit = (match[2] || "deg").toLowerCase();
  switch (unit) {
    case "rad":
      return (num * 180) / Math.PI;
    case "grad":
      return num * 0.9;
    case "turn":
      return num * 360;
    default:
      return num;
  }
}

function parsePercent(token: string): number | null {
  const trimmed = token.trim();
  if (!trimmed.endsWith("%")) return null;
  const val = parseFloat(trimmed.slice(0, -1));
  return Number.isFinite(val) ? clamp(val, 0, 100) : null;
}

function parseHexToken(
  raw: string,
  from: number,
  to: number,
): CssColorMatch | null {
  const body = raw.slice(1);
  if (body.length === 3) {
    const hex6 = `#${body[0]}${body[0]}${body[1]}${body[1]}${body[2]}${body[2]}`.toLowerCase();
    return {
      from,
      to,
      raw,
      cssColor: raw,
      hex6,
      alpha: 1,
      format: "hex",
      meta: { hasAlpha: false },
    };
  }
  if (body.length === 4) {
    const hex6 = `#${body[0]}${body[0]}${body[1]}${body[1]}${body[2]}${body[2]}`.toLowerCase();
    const alphaByte = parseInt(`${body[3]}${body[3]}`, 16);
    return {
      from,
      to,
      raw,
      cssColor: raw,
      hex6,
      alpha: Number((alphaByte / 255).toFixed(2)),
      format: "hex",
      meta: { hasAlpha: true, rawAlpha: `${body[3]}${body[3]}`.toLowerCase() },
    };
  }
  if (body.length === 6) {
    return {
      from,
      to,
      raw,
      cssColor: raw,
      hex6: raw.toLowerCase(),
      alpha: 1,
      format: "hex",
      meta: { hasAlpha: false },
    };
  }
  if (body.length === 8) {
    const alphaByte = parseInt(body.slice(6, 8), 16);
    return {
      from,
      to,
      raw,
      cssColor: raw,
      hex6: `#${body.slice(0, 6).toLowerCase()}`,
      alpha: Number((alphaByte / 255).toFixed(2)),
      format: "hex",
      meta: { hasAlpha: true, rawAlpha: body.slice(6, 8).toLowerCase() },
    };
  }
  return null;
}

function splitFunctionalArgs(inner: string): {
  channels: string[];
  alphaToken?: string;
  spaceSeparated: boolean;
} | null {
  const trimmed = inner.trim();
  if (!trimmed) return null;

  if (trimmed.includes(",")) {
    const parts = trimmed.split(",").map((p) => p.trim());
    if (parts.length !== 3 && parts.length !== 4) return null;
    return {
      channels: parts.slice(0, 3),
      alphaToken: parts[3],
      spaceSeparated: false,
    };
  }

  const [channelPart, alphaPart] = trimmed.split("/");
  const channels = channelPart.trim().split(/\s+/).filter(Boolean);
  if (channels.length !== 3) return null;
  return {
    channels,
    alphaToken: alphaPart?.trim(),
    spaceSeparated: true,
  };
}

function parseFunctionalToken(
  raw: string,
  from: number,
  to: number,
): CssColorMatch | null {
  const openIdx = raw.indexOf("(");
  if (openIdx === -1 || !raw.endsWith(")")) return null;

  const fnName = raw.slice(0, openIdx).toLowerCase();
  const inner = raw.slice(openIdx + 1, -1);

  if (fnName === "rgb" || fnName === "rgba") {
    const parsed = splitFunctionalArgs(inner);
    if (!parsed) return null;
    const r = parseRgbChannel(parsed.channels[0]);
    const g = parseRgbChannel(parsed.channels[1]);
    const b = parseRgbChannel(parsed.channels[2]);
    if (r === null || g === null || b === null) return null;

    const { alpha, isPercent } = parseAlpha(parsed.alphaToken);
    return {
      from,
      to,
      raw,
      cssColor: raw,
      hex6: rgbToHex6(r, g, b),
      alpha,
      format: "rgb",
      meta: {
        hasAlpha: Boolean(parsed.alphaToken),
        fnName,
        spaceSeparated: parsed.spaceSeparated,
        alphaAsPercent: isPercent,
        rawAlpha: parsed.alphaToken,
      },
    };
  }

  if (fnName === "hsl" || fnName === "hsla") {
    const parsed = splitFunctionalArgs(inner);
    if (!parsed) return null;
    const h = parseHue(parsed.channels[0]);
    const s = parsePercent(parsed.channels[1]);
    const l = parsePercent(parsed.channels[2]);
    if (h === null || s === null || l === null) return null;

    const [r, g, b] = hslToRgb(h, s, l);
    const { alpha, isPercent } = parseAlpha(parsed.alphaToken);
    return {
      from,
      to,
      raw,
      cssColor: raw,
      hex6: rgbToHex6(r, g, b),
      alpha,
      format: "hsl",
      meta: {
        hasAlpha: Boolean(parsed.alphaToken),
        fnName,
        spaceSeparated: parsed.spaceSeparated,
        alphaAsPercent: isPercent,
        rawAlpha: parsed.alphaToken,
      },
    };
  }

  // Modern CSS Color 4 formats (hwb, lab, lch, oklab, oklch): display swatch read-only.
  if (
    typeof CSS !== "undefined" &&
    typeof CSS.supports === "function" &&
    !CSS.supports("color", raw)
  ) {
    return null;
  }

  return {
    from,
    to,
    raw,
    cssColor: raw,
    hex6: null,
    alpha: 1,
    format: "modern",
  };
}

/**
 * Finds CSS color literals in a single line of text.
 */
export function findCssColorsInLine(lineText: string): CssColorMatch[] {
  const matches: CssColorMatch[] = [];
  COLOR_TOKEN_RE.lastIndex = 0;

  let match: RegExpExecArray | null;
  while ((match = COLOR_TOKEN_RE.exec(lineText)) !== null) {
    const raw = match[0];
    const from = match.index;
    const to = from + raw.length;

    const parsed = raw.startsWith("#")
      ? parseHexToken(raw, from, to)
      : parseFunctionalToken(raw, from, to);

    if (parsed) {
      matches.push(parsed);
    }
  }
  return matches;
}

/**
 * Formats a new `#rrggbb` color back into the original CSS color notation,
 * preserving alpha and comma/space syntax where applicable.
 */
export function formatColorFromHex(
  newHex6: string,
  original: CssColorMatch,
): string {
  const normalizedHex = newHex6.toLowerCase();
  const meta = original.meta;

  if (original.format === "hex") {
    if (meta?.hasAlpha) {
      const alphaHex = meta.rawAlpha ?? toHexByte(original.alpha * 255);
      return `${normalizedHex}${alphaHex}`;
    }
    return normalizedHex;
  }

  if (original.format === "rgb") {
    const [r, g, b] = hex6ToRgb(normalizedHex);
    const fn = meta?.fnName ?? (meta?.hasAlpha ? "rgba" : "rgb");
    if (meta?.spaceSeparated) {
      return meta.hasAlpha
        ? `${fn}(${r} ${g} ${b} / ${meta.rawAlpha ?? original.alpha})`
        : `${fn}(${r} ${g} ${b})`;
    }
    return meta?.hasAlpha
      ? `${fn}(${r}, ${g}, ${b}, ${meta.rawAlpha ?? original.alpha})`
      : `${fn}(${r}, ${g}, ${b})`;
  }

  if (original.format === "hsl") {
    const [r, g, b] = hex6ToRgb(normalizedHex);
    const [h, s, l] = rgbToHsl(r, g, b);
    const fn = meta?.fnName ?? (meta?.hasAlpha ? "hsla" : "hsl");
    if (meta?.spaceSeparated) {
      return meta.hasAlpha
        ? `${fn}(${h} ${s}% ${l}% / ${meta.rawAlpha ?? original.alpha})`
        : `${fn}(${h} ${s}% ${l}%)`;
    }
    return meta?.hasAlpha
      ? `${fn}(${h}, ${s}%, ${l}%, ${meta.rawAlpha ?? original.alpha})`
      : `${fn}(${h}, ${s}%, ${l}%)`;
  }

  return normalizedHex;
}

/**
 * Converts a `#rrggbb` + alpha pair into HSVA for the interactive color picker.
 */
export function hex6ToHsva(hex6: string, alpha = 1): HsvaColor {
  const [rRaw, gRaw, bRaw] = hex6ToRgb(hex6);
  const r = clamp(rRaw, 0, 255) / 255;
  const g = clamp(gRaw, 0, 255) / 255;
  const b = clamp(bRaw, 0, 255) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;

  let h = 0;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h = (h * 60 + 360) % 360;
  }

  return {
    h,
    s: max === 0 ? 0 : d / max,
    v: max,
    a: clamp(alpha, 0, 1),
  };
}

/**
 * Converts HSVA to 0-255 RGB channels.
 */
export function hsvaToRgb(hsva: HsvaColor): [number, number, number] {
  const h = ((hsva.h % 360) + 360) % 360;
  const s = clamp(hsva.s, 0, 1);
  const v = clamp(hsva.v, 0, 1);
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;

  let r1 = 0;
  let g1 = 0;
  let b1 = 0;
  if (h < 60) [r1, g1, b1] = [c, x, 0];
  else if (h < 120) [r1, g1, b1] = [x, c, 0];
  else if (h < 180) [r1, g1, b1] = [0, c, x];
  else if (h < 240) [r1, g1, b1] = [0, x, c];
  else if (h < 300) [r1, g1, b1] = [x, 0, c];
  else [r1, g1, b1] = [c, 0, x];

  return [
    Math.round((r1 + m) * 255),
    Math.round((g1 + m) * 255),
    Math.round((b1 + m) * 255),
  ];
}

export function hsvaToHex6(hsva: HsvaColor): string {
  const [r, g, b] = hsvaToRgb(hsva);
  return rgbToHex6(r, g, b);
}

export function hsvaToCssPreview(hsva: HsvaColor): string {
  const [r, g, b] = hsvaToRgb(hsva);
  const a = Number(clamp(hsva.a, 0, 1).toFixed(2));
  return a < 1 ? `rgba(${r}, ${g}, ${b}, ${a})` : `rgb(${r}, ${g}, ${b})`;
}

/**
 * Formats an HSVA color into `hex`, `rgb`, or `hsl`, automatically including
 * the alpha channel when `a < 1` or when `original` originally had alpha.
 */
export function formatHsvaColor(
  hsva: HsvaColor,
  targetFormat: "hex" | "rgb" | "hsl",
  spaceSeparated = false,
): string {
  const [r, g, b] = hsvaToRgb(hsva);
  const a = Number(clamp(hsva.a, 0, 1).toFixed(2));
  const hasAlpha = a < 1;

  if (targetFormat === "hex") {
    const hex6 = rgbToHex6(r, g, b);
    return hasAlpha ? `${hex6}${toHexByte(a * 255)}` : hex6;
  }

  if (targetFormat === "rgb") {
    if (spaceSeparated) {
      return hasAlpha ? `rgb(${r} ${g} ${b} / ${a})` : `rgb(${r} ${g} ${b})`;
    }
    return hasAlpha ? `rgba(${r}, ${g}, ${b}, ${a})` : `rgb(${r}, ${g}, ${b})`;
  }

  const [h, s, l] = rgbToHsl(r, g, b);
  if (spaceSeparated) {
    return hasAlpha ? `hsl(${h} ${s}% ${l}% / ${a})` : `hsl(${h} ${s}% ${l}%)`;
  }
  return hasAlpha ? `hsla(${h}, ${s}%, ${l}%, ${a})` : `hsl(${h}, ${s}%, ${l}%)`;
}

/**
 * Parses a single user-entered color string (hex, rgb, or hsl) into HSVA.
 */
export function parseColorTextToHsva(text: string): HsvaColor | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const matches = findCssColorsInLine(trimmed);
  if (matches.length !== 1 || !matches[0].hex6) return null;
  if (matches[0].raw.length !== trimmed.length) return null;
  return hex6ToHsva(matches[0].hex6, matches[0].alpha);
}
