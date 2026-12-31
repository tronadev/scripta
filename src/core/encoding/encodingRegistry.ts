import type { SupportedEncoding } from "../types/file.types";

export type EncodingCategory = "Standard" | "Character Sets";

export interface EncodingDescriptor {
  id: SupportedEncoding;
  label: string;
  shortLabel: string;
  decoderLabel: string;
  category: EncodingCategory;
  bom?: readonly number[];
  /** True when Scripta can faithfully encode text into this charset. */
  canEncode: boolean;
}

/**
 * Single source of truth for all supported text encodings.
 * Add new encodings here without touching switch/if chains elsewhere.
 */
export const ENCODING_DESCRIPTORS: readonly EncodingDescriptor[] = [
  {
    id: "ANSI",
    label: "ANSI (Windows-1252)",
    shortLabel: "Windows-1252",
    decoderLabel: "windows-1252",
    category: "Standard",
    canEncode: true,
  },
  {
    id: "UTF-8",
    label: "UTF-8",
    shortLabel: "UTF-8",
    decoderLabel: "utf-8",
    category: "Standard",
    canEncode: true,
  },
  {
    id: "UTF-8-BOM",
    label: "UTF-8-BOM",
    shortLabel: "UTF-8 BOM",
    decoderLabel: "utf-8",
    category: "Standard",
    bom: [0xef, 0xbb, 0xbf],
    canEncode: true,
  },
  {
    id: "UTF-16 LE BOM",
    label: "UTF-16 LE BOM",
    shortLabel: "UTF-16 LE",
    decoderLabel: "utf-16le",
    category: "Standard",
    bom: [0xff, 0xfe],
    canEncode: true,
  },
  {
    id: "UTF-16 BE BOM",
    label: "UTF-16 BE BOM",
    shortLabel: "UTF-16 BE",
    decoderLabel: "utf-16be",
    category: "Standard",
    bom: [0xfe, 0xff],
    canEncode: true,
  },
  {
    id: "windows-1258",
    label: "Vietnamese (Windows-1258)",
    shortLabel: "Windows-1258",
    decoderLabel: "windows-1258",
    category: "Character Sets",
    canEncode: false,
  },
  {
    id: "Shift_JIS",
    label: "Japanese (Shift-JIS)",
    shortLabel: "Shift-JIS",
    decoderLabel: "shift_jis",
    category: "Character Sets",
    canEncode: false,
  },
  {
    id: "GBK",
    label: "Chinese Simplified (GBK)",
    shortLabel: "GBK",
    decoderLabel: "gbk",
    category: "Character Sets",
    canEncode: false,
  },
  {
    id: "ISO-8859-1",
    label: "Western European (ISO-8859-1)",
    shortLabel: "ISO-8859-1",
    decoderLabel: "iso-8859-1",
    category: "Character Sets",
    canEncode: true,
  },
];

export const ENCODING_MAP: ReadonlyMap<SupportedEncoding, EncodingDescriptor> =
  new Map(ENCODING_DESCRIPTORS.map((desc) => [desc.id, desc]));

export const COMMON_ENCODINGS: readonly EncodingDescriptor[] =
  ENCODING_DESCRIPTORS.filter((desc) => desc.category === "Standard");

export const CHARACTER_SET_ENCODINGS: readonly EncodingDescriptor[] =
  ENCODING_DESCRIPTORS.filter((desc) => desc.category === "Character Sets");

export const ENCODABLE_ENCODINGS: readonly EncodingDescriptor[] =
  ENCODING_DESCRIPTORS.filter((desc) => desc.canEncode);

const DEFAULT_DESCRIPTOR = ENCODING_MAP.get("UTF-8")!;

export function isSupportedEncoding(value: unknown): value is SupportedEncoding {
  return (
    typeof value === "string" &&
    ENCODING_MAP.has(value as SupportedEncoding)
  );
}

export function getEncodingDescriptor(
  encoding: SupportedEncoding | string | undefined,
): EncodingDescriptor {
  if (encoding && isSupportedEncoding(encoding)) {
    return ENCODING_MAP.get(encoding) ?? DEFAULT_DESCRIPTOR;
  }
  return DEFAULT_DESCRIPTOR;
}

/**
 * Reverse lookup for the 27 Windows-1252 printable code points mapped to 0x80..0x9F
 * per the WHATWG Encoding Standard. All other 0x00..0xFF bytes match Unicode code points.
 */
export const WINDOWS_1252_EXTRA_TO_BYTE: ReadonlyMap<number, number> = new Map([
  [0x20ac, 0x80], // €
  [0x201a, 0x82], // ‚
  [0x0192, 0x83], // ƒ
  [0x201e, 0x84], // „
  [0x2026, 0x85], // …
  [0x2020, 0x86], // †
  [0x2021, 0x87], // ‡
  [0x02c6, 0x88], // ˆ
  [0x2030, 0x89], // ‰
  [0x0160, 0x8a], // Š
  [0x2039, 0x8b], // ‹
  [0x0152, 0x8c], // Œ
  [0x017d, 0x8e], // Ž
  [0x2018, 0x91], // ‘
  [0x2019, 0x92], // ’
  [0x201c, 0x93], // “
  [0x201d, 0x94], // ”
  [0x2022, 0x95], // •
  [0x2013, 0x96], // –
  [0x2014, 0x97], // —
  [0x02dc, 0x98], // ˜
  [0x2122, 0x99], // ™
  [0x0161, 0x9a], // š
  [0x203a, 0x9b], // ›
  [0x0153, 0x9c], // œ
  [0x017e, 0x9e], // ž
  [0x0178, 0x9f], // Ÿ
]);

/**
 * Undefined Windows-1252 slots in 0x80..0x9F that should not be mapped directly
 * from Unicode C1 control code points when encoding.
 */
export const WINDOWS_1252_UNDEFINED_C1: ReadonlySet<number> = new Set([
  0x81, 0x8d, 0x8f, 0x90, 0x9d,
]);
