/**
 * Pure numeric, radix, statistics, and unit conversion utilities exposed via `context.utils`.
 */

function parseBigIntInBase(raw: string, base: number): bigint {
  const cleaned = raw.trim().toLowerCase();
  if (!cleaned) throw new Error("Value cannot be empty.");

  const isNegative = cleaned.startsWith("-");
  let digits = isNegative || cleaned.startsWith("+") ? cleaned.slice(1) : cleaned;

  if (base === 16 && digits.startsWith("0x")) digits = digits.slice(2);
  else if (base === 2 && digits.startsWith("0b")) digits = digits.slice(2);
  else if (base === 8 && digits.startsWith("0o")) digits = digits.slice(2);

  if (!digits) throw new Error(`Invalid base-${base} value: "${raw}".`);

  const alphabet = "0123456789abcdefghijklmnopqrstuvwxyz";
  const bigBase = BigInt(base);
  let acc = 0n;

  for (const ch of digits) {
    const val = alphabet.indexOf(ch);
    if (val < 0 || val >= base) {
      throw new Error(`Invalid digit "${ch}" for base ${base}.`);
    }
    acc = acc * bigBase + BigInt(val);
  }
  return isNegative ? -acc : acc;
}

export function convertBase(
  value: string | number,
  fromBase = 10,
  toBase = 16,
): string {
  if (
    !Number.isInteger(fromBase) ||
    fromBase < 2 ||
    fromBase > 36 ||
    !Number.isInteger(toBase) ||
    toBase < 2 ||
    toBase > 36
  ) {
    throw new Error("Base must be an integer between 2 and 36.");
  }
  const parsed = parseBigIntInBase(String(value), fromBase);
  const result = parsed.toString(toBase);
  return toBase === 16 ? result.toUpperCase() : result;
}

export function numberStats(text: string): {
  count: number;
  sum: number;
  avg: number;
  min: number;
  max: number;
  median: number;
} {
  const matches = String(text ?? "").match(/-?\d+(?:\.\d+)?/g) ?? [];
  const nums = matches.map(Number).filter((n) => Number.isFinite(n));
  if (nums.length === 0) {
    return { count: 0, sum: 0, avg: 0, min: 0, max: 0, median: 0 };
  }

  const sorted = [...nums].sort((a, b) => a - b);
  const count = sorted.length;
  const sum = sorted.reduce((acc, n) => acc + n, 0);
  const mid = Math.floor(count / 2);
  const median =
    count % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];

  return {
    count,
    sum,
    avg: Number((sum / count).toFixed(6)),
    min: sorted[0],
    max: sorted[count - 1],
    median,
  };
}

export function formatNumber(
  value: number | string,
  decimals?: number,
  locale = "en-US",
): string {
  const num = Number(value);
  if (!Number.isFinite(num)) {
    throw new Error(`Invalid number: "${String(value)}".`);
  }
  const options: Intl.NumberFormatOptions =
    typeof decimals === "number" && decimals >= 0
      ? { minimumFractionDigits: decimals, maximumFractionDigits: decimals }
      : { maximumFractionDigits: 6 };
  return new Intl.NumberFormat(locale, options).format(num);
}

export function formatBytes(bytes: number | string, decimals = 2): string {
  const num = Number(bytes);
  if (!Number.isFinite(num)) {
    throw new Error(`Invalid byte value: "${String(bytes)}".`);
  }
  if (num === 0) return "0 B";
  const sign = num < 0 ? "-" : "";
  const abs = Math.abs(num);
  const k = 1024;
  const units = ["B", "KB", "MB", "GB", "TB", "PB"];
  const idx = Math.min(
    units.length - 1,
    Math.floor(Math.log(abs) / Math.log(k)),
  );
  const scaled = abs / Math.pow(k, idx);
  const fixed = idx === 0 ? String(Math.round(scaled)) : scaled.toFixed(Math.max(0, decimals)).replace(/\.?0+$/, "");
  return `${sign}${fixed} ${units[idx]}`;
}

const LENGTH_TO_M: Record<string, number> = {
  mm: 0.001,
  cm: 0.01,
  m: 1,
  km: 1000,
  in: 0.0254,
  ft: 0.3048,
  yd: 0.9144,
  mi: 1609.344,
};

const MASS_TO_G: Record<string, number> = {
  mg: 0.001,
  g: 1,
  kg: 1000,
  t: 1_000_000,
  oz: 28.349523125,
  lb: 453.59237,
};

export function convertUnit(
  value: number | string,
  fromUnit: string,
  toUnit: string,
): number {
  const num = Number(value);
  if (!Number.isFinite(num)) {
    throw new Error(`Invalid value: "${String(value)}".`);
  }
  const from = fromUnit.trim().toLowerCase();
  const to = toUnit.trim().toLowerCase();
  if (from === to) return num;

  // Temperature
  if (["c", "f", "k"].includes(from) && ["c", "f", "k"].includes(to)) {
    const celsius =
      from === "c" ? num : from === "f" ? ((num - 32) * 5) / 9 : num - 273.15;
    const out =
      to === "c" ? celsius : to === "f" ? (celsius * 9) / 5 + 32 : celsius + 273.15;
    return Number(out.toFixed(6));
  }

  // Length
  if (from in LENGTH_TO_M && to in LENGTH_TO_M) {
    return Number(((num * LENGTH_TO_M[from]) / LENGTH_TO_M[to]).toFixed(6));
  }

  // Mass
  if (from in MASS_TO_G && to in MASS_TO_G) {
    return Number(((num * MASS_TO_G[from]) / MASS_TO_G[to]).toFixed(6));
  }

  throw new Error(`Unsupported unit conversion: ${fromUnit} → ${toUnit}`);
}

const ROMAN_PAIRS: ReadonlyArray<readonly [number, string]> = [
  [1000, "M"],
  [900, "CM"],
  [500, "D"],
  [400, "CD"],
  [100, "C"],
  [90, "XC"],
  [50, "L"],
  [40, "XL"],
  [10, "X"],
  [9, "IX"],
  [5, "V"],
  [4, "IV"],
  [1, "I"],
];

const ROMAN_VALUES: Record<string, number> = {
  I: 1,
  V: 5,
  X: 10,
  L: 50,
  C: 100,
  D: 500,
  M: 1000,
};

export function romanConvert(value: number | string): string | number {
  const str = String(value).trim();
  if (!str) throw new Error("Value cannot be empty.");

  if (/^\d+$/.test(str)) {
    let n = Number(str);
    if (!Number.isInteger(n) || n < 1 || n > 3999) {
      throw new Error("Roman numerals support integers from 1 to 3999.");
    }
    let out = "";
    for (const [val, sym] of ROMAN_PAIRS) {
      while (n >= val) {
        out += sym;
        n -= val;
      }
    }
    return out;
  }

  const upper = str.toUpperCase();
  if (!/^[IVXLCDM]+$/.test(upper)) {
    throw new Error(`Invalid Roman numeral: "${str}".`);
  }
  let total = 0;
  for (let i = 0; i < upper.length; i++) {
    const curr = ROMAN_VALUES[upper[i]];
    const next = ROMAN_VALUES[upper[i + 1]] ?? 0;
    total += curr < next ? -curr : curr;
  }
  return total;
}
