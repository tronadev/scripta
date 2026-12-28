/**
 * Pure structured-data & color conversion utilities exposed via `context.utils`.
 */

export function jsonPrettify(jsonStr: string, indent = 2): string {
  const indentSize = typeof indent === "number" ? indent : 2;
  const parsed: unknown = JSON.parse(jsonStr);
  return JSON.stringify(parsed, null, indentSize);
}

export function jsonMinify(jsonStr: string): string {
  const parsed: unknown = JSON.parse(jsonStr);
  return JSON.stringify(parsed);
}

export function csvToJson(csvText: string, delimiter = ","): string {
  if (!csvText) return "[]";
  const sep = delimiter || ",";
  const lines = String(csvText).trim().split(/\r?\n/);
  if (lines.length === 0 || !lines[0]) return "[]";

  const headers = lines[0]
    .split(sep)
    .map((h) => h.trim().replace(/^"|"$/g, ""));
  const result: Array<Record<string, string>> = [];

  for (let i = 1; i < lines.length; i++) {
    if (!lines[i].trim()) continue;
    const values = lines[i]
      .split(sep)
      .map((v) => v.trim().replace(/^"|"$/g, ""));
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      obj[h] = values[idx] !== undefined ? values[idx] : "";
    });
    result.push(obj);
  }
  return JSON.stringify(result, null, 2);
}

export function jsonToCsv(jsonStr: string, delimiter = ","): string {
  const sep = delimiter || ",";
  const data: unknown = JSON.parse(jsonStr);
  if (!Array.isArray(data) || data.length === 0) return "";

  const first = data[0] as Record<string, unknown>;
  const keys = Object.keys(first);
  const escapeVal = (val: unknown): string => {
    const str = String(val === undefined || val === null ? "" : val);
    if (str.includes(sep) || str.includes('"') || str.includes("\n")) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const headerLine = keys.map(escapeVal).join(sep);
  const rows = data.map((item) => {
    const record = item as Record<string, unknown>;
    return keys.map((k) => escapeVal(record[k])).join(sep);
  });
  return [headerLine, ...rows].join("\n");
}

export function colorConvert(colorStr: string, targetFormat = "RGB"): string {
  let hex = String(colorStr).trim().replace(/^#/, "");
  if (hex.length === 3) {
    hex = hex
      .split("")
      .map((c) => c + c)
      .join("");
  }
  if (!/^[0-9a-fA-F]{6}$/.test(hex)) {
    throw new Error(`Invalid HEX color: ${colorStr}`);
  }
  const num = parseInt(hex, 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;

  if (targetFormat === "RGB") return `rgb(${r}, ${g}, ${b})`;
  if (targetFormat === "RGBA") return `rgba(${r}, ${g}, ${b}, 1)`;
  if (targetFormat === "HSL") {
    const rNorm = r / 255;
    const gNorm = g / 255;
    const bNorm = b / 255;
    const max = Math.max(rNorm, gNorm, bNorm);
    const min = Math.min(rNorm, gNorm, bNorm);
    let h = 0;
    let s = 0;
    const l = (max + min) / 2;

    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      switch (max) {
        case rNorm:
          h = (gNorm - bNorm) / d + (gNorm < bNorm ? 6 : 0);
          break;
        case gNorm:
          h = (bNorm - rNorm) / d + 2;
          break;
        case bNorm:
          h = (rNorm - gNorm) / d + 4;
          break;
      }
      h /= 6;
    }
    return `hsl(${Math.round(h * 360)}, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%)`;
  }
  return `#${hex}`;
}
