export type {
  EncodingCategory,
  EncodingDescriptor,
} from "./encodingRegistry";
export {
  CHARACTER_SET_ENCODINGS,
  COMMON_ENCODINGS,
  ENCODABLE_ENCODINGS,
  ENCODING_DESCRIPTORS,
  ENCODING_MAP,
  getEncodingDescriptor,
  isSupportedEncoding,
} from "./encodingRegistry";
export type {
  DecodedFileResult,
  DetectedEncodingResult,
  EncodeResult,
} from "./encodingService";
export {
  decodeBuffer,
  decodeFileBytes,
  detectEncodingFromBuffer,
  encodeString,
  encodeText,
  getEncodedByteLength,
} from "./encodingService";
export {
  clearRawBuffers,
  deleteRawBuffer,
  getRawBuffer,
  hasRawBuffer,
  retainRawBuffers,
  setRawBuffer,
  stripLegacyRawBuffer,
} from "./rawBufferStore";
