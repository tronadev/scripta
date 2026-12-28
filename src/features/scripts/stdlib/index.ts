import {
  capitalize,
  slugify,
  sortLines,
  removeDuplicateLines,
  trimLines,
  filterLines,
  insertSeparator,
  convertCase,
} from "./textUtils";
import {
  jsonPrettify,
  jsonMinify,
  csvToJson,
  jsonToCsv,
  colorConvert,
} from "./dataUtils";
import {
  base64Encode,
  base64Decode,
  urlEncodeDecode,
  htmlEntities,
  xorCipher,
} from "./encodingUtils";

export const SCRIPT_STDLIB = {
  capitalize,
  slugify,
  sortLines,
  removeDuplicateLines,
  trimLines,
  filterLines,
  insertSeparator,
  convertCase,
  jsonPrettify,
  jsonMinify,
  csvToJson,
  jsonToCsv,
  colorConvert,
  base64Encode,
  base64Decode,
  urlEncodeDecode,
  htmlEntities,
  xorCipher,
} as const;

export type ScriptStdlib = typeof SCRIPT_STDLIB;

export { STDLIB_ENTRIES, type StdlibCategory, type StdlibEntry } from "./metadata";
