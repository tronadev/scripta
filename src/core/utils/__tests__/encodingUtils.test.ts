import { describe, it, expect, beforeEach } from "vitest";
import {
  clearRawBuffers,
  decodeBuffer,
  decodeFileBytes,
  deleteRawBuffer,
  detectEncodingFromBuffer,
  encodeString,
  encodeText,
  getEncodedByteLength,
  getEncodingDescriptor,
  getRawBuffer,
  hasRawBuffer,
  retainRawBuffers,
  setRawBuffer,
  stripLegacyRawBuffer,
} from "../../encoding";

describe("encoding core", () => {
  beforeEach(() => {
    clearRawBuffers();
  });

  it("detects UTF-8-BOM, UTF-16 LE/BE BOM, guards UTF-32 BOM, and validates strict UTF-8", () => {
    expect(
      detectEncodingFromBuffer(new Uint8Array([0xef, 0xbb, 0xbf, 0x41])),
    ).toEqual({
      encoding: "UTF-8-BOM",
      hasBOM: true,
      bomOffset: 3,
      confidence: "bom",
    });

    expect(
      detectEncodingFromBuffer(new Uint8Array([0xff, 0xfe, 0x41, 0x00])),
    ).toEqual({
      encoding: "UTF-16 LE BOM",
      hasBOM: true,
      bomOffset: 2,
      confidence: "bom",
    });

    expect(
      detectEncodingFromBuffer(new Uint8Array([0xfe, 0xff, 0x00, 0x41])),
    ).toEqual({
      encoding: "UTF-16 BE BOM",
      hasBOM: true,
      bomOffset: 2,
      confidence: "bom",
    });

    // UTF-32 LE BOM must NOT be misidentified as UTF-16 LE BOM
    expect(
      detectEncodingFromBuffer(
        new Uint8Array([0xff, 0xfe, 0x00, 0x00, 0x41, 0x00, 0x00, 0x00]),
      ).encoding,
    ).toBe("UTF-8");

    // Valid UTF-8 without BOM
    expect(detectEncodingFromBuffer(new Uint8Array([0x41, 0x42]))).toEqual({
      encoding: "UTF-8",
      hasBOM: false,
      bomOffset: 0,
      confidence: "utf8-strict",
    });

    // Invalid UTF-8 bytes (e.g. Windows-1252 `café` = 63 61 66 E9) fall back to ANSI
    expect(
      detectEncodingFromBuffer(new Uint8Array([0x63, 0x61, 0x66, 0xe9])),
    ).toEqual({
      encoding: "ANSI",
      hasBOM: false,
      bomOffset: 0,
      confidence: "heuristic",
    });
  });

  it("roundtrips encodeString and decodeBuffer for UTF-8 and BOM encodings", () => {
    const sample = "Xin chào Scripta ✨";

    const utf8 = encodeString(sample, "UTF-8");
    expect(decodeBuffer(utf8, "UTF-8")).toBe(sample);

    const utf8Bom = encodeString(sample, "UTF-8-BOM");
    expect(Array.from(utf8Bom.slice(0, 3))).toEqual([0xef, 0xbb, 0xbf]);
    expect(decodeBuffer(utf8Bom, "UTF-8-BOM")).toBe(sample);

    const utf16Le = encodeString(sample, "UTF-16 LE BOM");
    expect(Array.from(utf16Le.slice(0, 2))).toEqual([0xff, 0xfe]);
    expect(decodeBuffer(utf16Le, "UTF-16 LE BOM")).toBe(sample);

    const utf16Be = encodeString(sample, "UTF-16 BE BOM");
    expect(Array.from(utf16Be.slice(0, 2))).toEqual([0xfe, 0xff]);
    expect(decodeBuffer(utf16Be, "UTF-16 BE BOM")).toBe(sample);
  });

  it("faithfully encodes Windows-1252 (ANSI) and ISO-8859-1 and reports lossy replacements", () => {
    const cp1252Sample = "café € — “Scripta”™";
    const cp1252Res = encodeText(cp1252Sample, "ANSI");
    expect(cp1252Res.replacedCount).toBe(0);
    expect(cp1252Res.fallbackToUtf8).toBe(false);
    // 'é' is 0xE9 (single byte, not UTF-8 0xC3 0xA9), '€' is 0x80
    expect(cp1252Res.bytes[3]).toBe(0xe9);
    expect(cp1252Res.bytes[5]).toBe(0x80);
    expect(decodeBuffer(cp1252Res.bytes, "ANSI")).toBe(cp1252Sample);

    // Vietnamese 'ặ' and emoji cannot be represented in Windows-1252
    const lossyCp1252 = encodeText("ặ✨", "ANSI");
    expect(lossyCp1252.replacedCount).toBe(2);
    expect(decodeBuffer(lossyCp1252.bytes, "ANSI")).toBe("??");

    // ISO-8859-1 encodes Latin-1 and replaces '€' (U+20AC)
    const latinRes = encodeText("café€", "ISO-8859-1");
    expect(latinRes.replacedCount).toBe(1);
    expect(decodeBuffer(latinRes.bytes, "ISO-8859-1")).toBe("café?");
  });

  it("flags decode-only charsets with fallbackToUtf8", () => {
    for (const id of ["Shift_JIS", "GBK", "windows-1258"] as const) {
      expect(getEncodingDescriptor(id).canEncode).toBe(false);
      const res = encodeText("Hello", id);
      expect(res.fallbackToUtf8).toBe(true);
    }
  });

  it("matches getEncodedByteLength with actual encoded byte length", () => {
    const sample = "Xin chào € ✨\r\nEnd";
    for (const id of [
      "UTF-8",
      "UTF-8-BOM",
      "UTF-16 LE BOM",
      "UTF-16 BE BOM",
      "ANSI",
      "ISO-8859-1",
    ] as const) {
      expect(getEncodedByteLength(sample, id)).toBe(
        encodeText(sample, id).bytes.byteLength,
      );
    }
  });

  it("honors explicit BOM over preferredEncoding in decodeFileBytes", () => {
    const bytes = encodeString("Hello\r\nBOM", "UTF-16 LE BOM");
    const decoded = decodeFileBytes(bytes, "ANSI");
    expect(decoded.encoding).toBe("UTF-16 LE BOM");
    expect(decoded.content).toBe("Hello\r\nBOM");
    expect(decoded.lineEnding).toBe("CRLF");
  });

  it("manages rawBufferStore lifecycle and strips legacy rawBuffer fields", () => {
    const bytes = new Uint8Array([1, 2, 3]);
    setRawBuffer("t1", bytes);
    setRawBuffer("t2", bytes);
    expect(hasRawBuffer("t1")).toBe(true);
    expect(getRawBuffer("t1")).toBe(bytes);

    retainRawBuffers(["t2"]);
    expect(hasRawBuffer("t1")).toBe(false);
    expect(hasRawBuffer("t2")).toBe(true);

    deleteRawBuffer("t2");
    expect(hasRawBuffer("t2")).toBe(false);

    const legacy = { id: "x", rawBuffer: { 0: 65, 1: 66 } };
    const cleaned = stripLegacyRawBuffer(legacy);
    expect("rawBuffer" in cleaned).toBe(false);
  });
});
