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

export function csvToMarkdownTable(csvText: string, delimiter = ","): string {
  if (!csvText || !String(csvText).trim()) return "";
  const sep = delimiter || ",";
  const lines = String(csvText)
    .trim()
    .split(/\r?\n/)
    .filter((l) => l.trim().length > 0);
  if (lines.length === 0) return "";

  const rows = lines.map((line) =>
    line.split(sep).map((cell) => cell.trim().replace(/^"|"$/g, "")),
  );
  const header = rows[0];
  const divider = header.map(() => "---");
  return [
    `| ${header.join(" | ")} |`,
    `| ${divider.join(" | ")} |`,
    ...rows.slice(1).map((r) => `| ${r.join(" | ")} |`),
  ].join("\n");
}

function sortObjectKeysDeep(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sortObjectKeysDeep);
  }
  if (value !== null && typeof value === "object") {
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(value as Record<string, unknown>).sort()) {
      sorted[key] = sortObjectKeysDeep((value as Record<string, unknown>)[key]);
    }
    return sorted;
  }
  return value;
}

export function jsonSortKeys(jsonStr: string, indent = 2): string {
  const indentSize = typeof indent === "number" ? indent : 2;
  const parsed: unknown = JSON.parse(jsonStr);
  return JSON.stringify(sortObjectKeysDeep(parsed), null, indentSize);
}

export function jsonFlatten(jsonStr: string, delimiter = "."): string {
  const sep = delimiter || ".";
  const parsed: unknown = JSON.parse(jsonStr);
  const out: Record<string, unknown> = {};

  const walk = (node: unknown, prefix: string) => {
    if (node !== null && typeof node === "object" && !Array.isArray(node)) {
      const entries = Object.entries(node as Record<string, unknown>);
      if (entries.length === 0 && prefix) {
        out[prefix] = {};
        return;
      }
      for (const [k, v] of entries) {
        walk(v, prefix ? `${prefix}${sep}${k}` : k);
      }
    } else if (prefix) {
      out[prefix] = node;
    }
  };

  walk(parsed, "");
  return JSON.stringify(out, null, 2);
}

export function jsonUnflatten(jsonStr: string, delimiter = "."): string {
  const sep = delimiter || ".";
  const parsed = JSON.parse(jsonStr) as Record<string, unknown>;
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return JSON.stringify(parsed, null, 2);
  }

  const result: Record<string, unknown> = {};
  for (const [flatKey, value] of Object.entries(parsed)) {
    const parts = flatKey.split(sep);
    let cursor = result;
    for (let i = 0; i < parts.length - 1; i++) {
      const part = parts[i];
      if (
        !(part in cursor) ||
        cursor[part] === null ||
        typeof cursor[part] !== "object" ||
        Array.isArray(cursor[part])
      ) {
        cursor[part] = {};
      }
      cursor = cursor[part] as Record<string, unknown>;
    }
    cursor[parts[parts.length - 1]] = value;
  }
  return JSON.stringify(result, null, 2);
}

export function parseQueryString(query: string): string {
  const cleaned = String(query ?? "")
    .trim()
    .replace(/^[?#]/, "");
  const params = new URLSearchParams(cleaned);
  const result: Record<string, string | string[]> = {};
  params.forEach((value, key) => {
    if (key in result) {
      const existing = result[key];
      result[key] = Array.isArray(existing)
        ? [...existing, value]
        : [existing, value];
    } else {
      result[key] = value;
    }
  });
  return JSON.stringify(result, null, 2);
}

export function toQueryString(jsonStr: string): string {
  const parsed = JSON.parse(jsonStr) as Record<string, unknown>;
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Expected a JSON object.");
  }
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(parsed)) {
    if (v === undefined || v === null) continue;
    if (Array.isArray(v)) {
      v.forEach((item) => params.append(k, String(item)));
    } else {
      params.append(k, String(v));
    }
  }
  return params.toString();
}

export function parseTimestamp(input: string | number): {
  iso: string;
  local: string;
  unixSeconds: number;
  unixMs: number;
} {
  const raw = String(input ?? "").trim();
  let date: Date;
  if (!raw) {
    date = new Date();
  } else if (/^\d+$/.test(raw)) {
    const num = Number(raw);
    date = new Date(raw.length <= 10 ? num * 1000 : num);
  } else {
    date = new Date(raw);
  }
  if (Number.isNaN(date.getTime())) {
    throw new Error(`Invalid date or Unix timestamp: "${raw}".`);
  }
  return {
    iso: date.toISOString(),
    local: date.toLocaleString(),
    unixSeconds: Math.floor(date.getTime() / 1000),
    unixMs: date.getTime(),
  };
}
