/**
 * Backward-compatible re-export barrel over `src/core/encoding/`.
 */
export type { SupportedEncoding } from "../types/file.types";
export type {
  EncodingCategory,
  EncodingDescriptor as EncodingOption,
  EncodingDescriptor,
  DecodedFileResult,
  DetectedEncodingResult,
  EncodeResult,
} from "../encoding";
export {
  CHARACTER_SET_ENCODINGS,
  COMMON_ENCODINGS,
  ENCODABLE_ENCODINGS,
  ENCODING_DESCRIPTORS,
  ENCODING_MAP,
  decodeBuffer,
  decodeFileBytes,
  detectEncodingFromBuffer,
  encodeString,
  encodeText,
  getEncodedByteLength,
  getEncodingDescriptor,
  isSupportedEncoding,
} from "../encoding";
