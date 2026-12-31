import type { SupportedEncoding } from "../types/file.types";
import { detectLineEnding } from "../utils/fileDetection";
import {
  ENCODING_DESCRIPTORS,
  WINDOWS_1252_EXTRA_TO_BYTE,
  WINDOWS_1252_UNDEFINED_C1,
  getEncodingDescriptor,
  isSupportedEncoding,
} from "./encodingRegistry";

export interface DetectedEncodingResult {
  encoding: SupportedEncoding;
  hasBOM: boolean;
  bomOffset: number;
  confidence: "bom" | "utf8-strict" | "heuristic";
}

export interface DecodedFileResult {
  content: string;
  encoding: SupportedEncoding;
  lineEnding: "LF" | "CRLF";
  rawBytes: Uint8Array;
}

export interface EncodeResult {
  bytes: Uint8Array;
  /** Number of Unicode code points unrepresentable in target single-byte encoding (replaced with '?'). */
  replacedCount: number;
  /** True when the requested encoding is decode-only and output fell back to UTF-8. */
  fallbackToUtf8: boolean;
}

const utf8Encoder = new TextEncoder();

const BOM_DESCRIPTORS = ENCODING_DESCRIPTORS.filter((d) => d.bom).sort(
  (a, b) => (b.bom?.length ?? 0) - (a.bom?.length ?? 0),
);

function matchesBom(buffer: Uint8Array, bom: readonly number[]): boolean {
  if (buffer.length < bom.length) return false;
  for (let i = 0; i < bom.length; i++) {
    if (buffer[i] !== bom[i]) return false;
  }
  return true;
}

/**
 * Detects encoding from raw bytes using BOM checks first (including UTF-32 guards
 * so UTF-32 LE `FF FE 00 00` is not misidentified as UTF-16 LE), then strict UTF-8
 * validation with fallback to ANSI (Windows-1252) for invalid UTF-8 byte sequences.
 */
export function detectEncodingFromBuffer(
  buffer: Uint8Array,
): DetectedEncodingResult {
  // Guard against UTF-32 LE BOM (FF FE 00 00) being misclassified as UTF-16 LE BOM (FF FE).
  if (
    buffer.length >= 4 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xfe &&
    buffer[2] === 0x00 &&
    buffer[3] === 0x00
  ) {
    return {
      encoding: "UTF-8",
      hasBOM: false,
      bomOffset: 0,
      confidence: "heuristic",
    };
  }

  // Guard against UTF-32 BE BOM (00 00 FE FF).
  if (
    buffer.length >= 4 &&
    buffer[0] === 0x00 &&
    buffer[1] === 0x00 &&
    buffer[2] === 0xfe &&
    buffer[3] === 0xff
  ) {
    return {
      encoding: "UTF-8",
      hasBOM: false,
      bomOffset: 0,
      confidence: "heuristic",
    };
  }

  // Check registered BOM-bearing encodings (longest BOM first for safety).
  for (const desc of BOM_DESCRIPTORS) {
    if (desc.bom && matchesBom(buffer, desc.bom)) {
      return {
        encoding: desc.id,
        hasBOM: true,
        bomOffset: desc.bom.length,
        confidence: "bom",
      };
    }
  }

  if (buffer.length === 0) {
    return {
      encoding: "UTF-8",
      hasBOM: false,
      bomOffset: 0,
      confidence: "utf8-strict",
    };
  }

  try {
    new TextDecoder("utf-8", { fatal: true }).decode(buffer);
    return {
      encoding: "UTF-8",
      hasBOM: false,
      bomOffset: 0,
      confidence: "utf8-strict",
    };
  } catch {
    return {
      encoding: "ANSI",
      hasBOM: false,
      bomOffset: 0,
      confidence: "heuristic",
    };
  }
}

/**
 * Decodes a Uint8Array according to the specified encoding descriptor.
 * Strips matching BOM bytes explicitly and decodes with `ignoreBOM: true`.
 */
export function decodeBuffer(
  buffer: Uint8Array,
  encoding: SupportedEncoding,
): string {
  const desc = getEncodingDescriptor(encoding);
  const offset = desc.bom && matchesBom(buffer, desc.bom) ? desc.bom.length : 0;
  const slice = offset > 0 ? buffer.subarray(offset) : buffer;

  try {
    return new TextDecoder(desc.decoderLabel, { ignoreBOM: true }).decode(slice);
  } catch {
    return new TextDecoder("utf-8", { ignoreBOM: true }).decode(slice);
  }
}

/**
 * Unified byte-to-text pipeline for every file opening / reload entry point.
 * Honors explicit BOMs even if `preferredEncoding` disagrees; otherwise uses
 * `preferredEncoding` when valid, or auto-detects via `detectEncodingFromBuffer`.
 */
export function decodeFileBytes(
  buffer: Uint8Array,
  preferredEncoding?: SupportedEncoding | string,
): DecodedFileResult {
  const detected = detectEncodingFromBuffer(buffer);
  let resolvedEncoding: SupportedEncoding;

  if (detected.hasBOM) {
    resolvedEncoding = detected.encoding;
  } else if (preferredEncoding && isSupportedEncoding(preferredEncoding)) {
    resolvedEncoding = preferredEncoding;
  } else {
    resolvedEncoding = detected.encoding;
  }

  const content = decodeBuffer(buffer, resolvedEncoding);
  return {
    content,
    encoding: resolvedEncoding,
    lineEnding: detectLineEnding(content),
    rawBytes: buffer,
  };
}

function encodeWindows1252(text: string): EncodeResult {
  const out: number[] = [];
  let replacedCount = 0;

  for (const ch of text) {
    const code = ch.codePointAt(0)!;
    if (code <= 0x7f || (code >= 0xa0 && code <= 0xff)) {
      out.push(code);
    } else if (code >= 0x80 && code <= 0x9f && !WINDOWS_1252_UNDEFINED_C1.has(code)) {
      out.push(code);
    } else {
      const mapped = WINDOWS_1252_EXTRA_TO_BYTE.get(code);
      if (mapped !== undefined) {
        out.push(mapped);
      } else {
        out.push(0x3f); // '?'
        replacedCount++;
      }
    }
  }

  return {
    bytes: Uint8Array.from(out),
    replacedCount,
    fallbackToUtf8: false,
  };
}

function encodeIso88591(text: string): EncodeResult {
  const out: number[] = [];
  let replacedCount = 0;

  for (const ch of text) {
    const code = ch.codePointAt(0)!;
    if (code <= 0xff) {
      out.push(code);
    } else {
      out.push(0x3f); // '?'
      replacedCount++;
    }
  }

  return {
    bytes: Uint8Array.from(out),
    replacedCount,
    fallbackToUtf8: false,
  };
}

function encodeUtf16(
  text: string,
  bom: readonly number[],
  littleEndian: boolean,
): EncodeResult {
  const len = text.length;
  const result = new Uint8Array(bom.length + len * 2);
  result.set(bom, 0);
  const view = new DataView(result.buffer);
  for (let i = 0; i < len; i++) {
    view.setUint16(bom.length + i * 2, text.charCodeAt(i), littleEndian);
  }
  return {
    bytes: result,
    replacedCount: 0,
    fallbackToUtf8: false,
  };
}

/**
 * Encodes text into raw bytes for the requested encoding.
 * Reports lossy character replacements for single-byte encodings and flags
 * decode-only charsets that fall back to UTF-8.
 */
export function encodeText(
  text: string,
  encoding: SupportedEncoding,
): EncodeResult {
  const desc = getEncodingDescriptor(encoding);

  if (!desc.canEncode) {
    return {
      bytes: utf8Encoder.encode(text),
      replacedCount: 0,
      fallbackToUtf8: true,
    };
  }

  switch (desc.id) {
    case "UTF-8":
      return {
        bytes: utf8Encoder.encode(text),
        replacedCount: 0,
        fallbackToUtf8: false,
      };
    case "UTF-8-BOM": {
      const utf8Bytes = utf8Encoder.encode(text);
      const bom = desc.bom ?? [0xef, 0xbb, 0xbf];
      const result = new Uint8Array(bom.length + utf8Bytes.length);
      result.set(bom, 0);
      result.set(utf8Bytes, bom.length);
      return {
        bytes: result,
        replacedCount: 0,
        fallbackToUtf8: false,
      };
    }
    case "UTF-16 LE BOM":
      return encodeUtf16(text, desc.bom ?? [0xff, 0xfe], true);
    case "UTF-16 BE BOM":
      return encodeUtf16(text, desc.bom ?? [0xfe, 0xff], false);
    case "ANSI":
      return encodeWindows1252(text);
    case "ISO-8859-1":
      return encodeIso88591(text);
    default:
      return {
        bytes: utf8Encoder.encode(text),
        replacedCount: 0,
        fallbackToUtf8: true,
      };
  }
}

/**
 * Convenience wrapper returning encoded bytes only.
 */
export function encodeString(
  text: string,
  encoding: SupportedEncoding,
): Uint8Array {
  return encodeText(text, encoding).bytes;
}

function countUtf8ByteLength(text: string): number {
  let bytes = 0;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code < 0x80) {
      bytes += 1;
    } else if (code < 0x800) {
      bytes += 2;
    } else if (code >= 0xd800 && code <= 0xdbff && i + 1 < text.length) {
      const next = text.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        bytes += 4;
        i++;
      } else {
        bytes += 3;
      }
    } else {
      bytes += 3;
    }
  }
  return bytes;
}

/**
 * Computes the encoded byte length of `text` in `encoding` without allocating
 * a full byte buffer (fast path for StatusBar and TabInfoModal).
 */
export function getEncodedByteLength(
  text: string,
  encoding: SupportedEncoding | string | undefined,
): number {
  const desc = getEncodingDescriptor(encoding);

  if (desc.id === "UTF-16 LE BOM" || desc.id === "UTF-16 BE BOM") {
    return (desc.bom?.length ?? 2) + text.length * 2;
  }

  if (desc.id === "ANSI" || desc.id === "ISO-8859-1") {
    let count = 0;
    for (let i = 0; i < text.length; i++) {
      const code = text.charCodeAt(i);
      if (code >= 0xd800 && code <= 0xdbff && i + 1 < text.length) {
        const next = text.charCodeAt(i + 1);
        if (next >= 0xdc00 && next <= 0xdfff) {
          i++;
        }
      }
      count++;
    }
    return count;
  }

  const bomLen = desc.canEncode ? (desc.bom?.length ?? 0) : 0;
  return bomLen + countUtf8ByteLength(text);
}
