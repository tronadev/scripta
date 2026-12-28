export type StdlibCategory = "text" | "data" | "encoding";

export interface StdlibEntry {
  name: string;
  category: StdlibCategory;
  signature: string;
  description: string;
  example: string;
  snippet: string;
}

export const STDLIB_ENTRIES: readonly StdlibEntry[] = [
  // Text
  {
    name: "capitalize",
    category: "text",
    signature: "(str: string) => string",
    description: "Capitalizes the first letter of each word.",
    example: 'context.utils.capitalize("hello world") // "Hello World"',
    snippet: "context.utils.capitalize(text)",
  },
  {
    name: "slugify",
    category: "text",
    signature: "(str: string) => string",
    description: "Converts text into an ASCII-safe URL slug.",
    example: 'context.utils.slugify("Xin chào Scripta!") // "xin-chao-scripta"',
    snippet: "context.utils.slugify(text)",
  },
  {
    name: "sortLines",
    category: "text",
    signature: "(text: string, descending?: boolean, ignoreCase?: boolean) => string",
    description: "Sorts lines alphabetically with optional descending and case-folding.",
    example: 'context.utils.sortLines("b\\na\\nc", false, true)',
    snippet: "context.utils.sortLines(text, false, true)",
  },
  {
    name: "removeDuplicateLines",
    category: "text",
    signature: "(text: string) => string",
    description: "Removes duplicate lines while preserving first-seen order.",
    example: 'context.utils.removeDuplicateLines("a\\nb\\na") // "a\\nb"',
    snippet: "context.utils.removeDuplicateLines(text)",
  },
  {
    name: "trimLines",
    category: "text",
    signature: "(text: string) => string",
    description: "Trims leading and trailing whitespace from every line.",
    example: 'context.utils.trimLines("  hi  \\n  yo ")',
    snippet: "context.utils.trimLines(text)",
  },
  {
    name: "filterLines",
    category: "text",
    signature: "(text: string, pattern: string, invert?: boolean) => string",
    description: "Keeps or removes lines matching a regular expression pattern.",
    example: 'context.utils.filterLines(text, "ERROR|WARN", false)',
    snippet: 'context.utils.filterLines(text, "pattern", false)',
  },
  {
    name: "insertSeparator",
    category: "text",
    signature: '(text: string, separator?: string, mode?: "Every Character" | "Every Word") => string',
    description: "Inserts a custom delimiter after every character or word.",
    example: 'context.utils.insertSeparator("abc", "-") // "a-b-c"',
    snippet: 'context.utils.insertSeparator(text, "-", "Every Character")',
  },
  {
    name: "convertCase",
    category: "text",
    signature: "(text: string, targetCase: string) => string",
    description: "Converts text to UPPERCASE, lowercase, Title Case, camelCase, PascalCase, snake_case, kebab-case, or CONSTANT_CASE.",
    example: 'context.utils.convertCase("hello world", "camelCase") // "helloWorld"',
    snippet: 'context.utils.convertCase(text, "camelCase")',
  },
  // Data
  {
    name: "jsonPrettify",
    category: "data",
    signature: "(jsonStr: string, indent?: number) => string",
    description: "Parses and pretty-prints JSON with custom indentation.",
    example: "context.utils.jsonPrettify(text, 2)",
    snippet: "context.utils.jsonPrettify(text, 2)",
  },
  {
    name: "jsonMinify",
    category: "data",
    signature: "(jsonStr: string) => string",
    description: "Parses and minifies JSON into compact single-line format.",
    example: "context.utils.jsonMinify(text)",
    snippet: "context.utils.jsonMinify(text)",
  },
  {
    name: "csvToJson",
    category: "data",
    signature: "(csvText: string, delimiter?: string) => string",
    description: "Converts delimited CSV rows into a formatted JSON array.",
    example: 'context.utils.csvToJson(text, ",")',
    snippet: 'context.utils.csvToJson(text, ",")',
  },
  {
    name: "jsonToCsv",
    category: "data",
    signature: "(jsonStr: string, delimiter?: string) => string",
    description: "Converts a JSON array of objects into escaped CSV rows.",
    example: 'context.utils.jsonToCsv(text, ",")',
    snippet: 'context.utils.jsonToCsv(text, ",")',
  },
  {
    name: "colorConvert",
    category: "data",
    signature: '(colorStr: string, targetFormat?: "RGB" | "RGBA" | "HSL") => string',
    description: "Converts a HEX color (#rgb or #rrggbb) into RGB, RGBA, or HSL.",
    example: 'context.utils.colorConvert("#10b981", "RGB") // "rgb(16, 185, 129)"',
    snippet: 'context.utils.colorConvert(text, "RGB")',
  },
  // Encoding
  {
    name: "base64Encode",
    category: "encoding",
    signature: "(str: string) => string",
    description: "Encodes UTF-8 text into Base64.",
    example: 'context.utils.base64Encode("Scripta")',
    snippet: "context.utils.base64Encode(text)",
  },
  {
    name: "base64Decode",
    category: "encoding",
    signature: "(base64Str: string) => string",
    description: "Decodes Base64 text back into UTF-8.",
    example: 'context.utils.base64Decode("U2NyaXB0YQ==")',
    snippet: "context.utils.base64Decode(text)",
  },
  {
    name: "urlEncodeDecode",
    category: "encoding",
    signature: "(str: string, isDecode?: boolean) => string",
    description: "Encodes or decodes a URI component string.",
    example: 'context.utils.urlEncodeDecode("a b&c", false)',
    snippet: "context.utils.urlEncodeDecode(text, false)",
  },
  {
    name: "htmlEntities",
    category: "encoding",
    signature: "(text: string, isDecode?: boolean) => string",
    description: "Escapes or unescapes HTML special entities (&, <, >, \", ').",
    example: 'context.utils.htmlEntities("<div>hi</div>", false)',
    snippet: "context.utils.htmlEntities(text, false)",
  },
  {
    name: "xorCipher",
    category: "encoding",
    signature: "(text: string, password: string, isDecrypt?: boolean) => string",
    description: "Lightweight password-based XOR cipher encoded as Base64 (not for sensitive secrets).",
    example: 'context.utils.xorCipher(text, "secret", false)',
    snippet: "context.utils.xorCipher(text, inputs.password, false)",
  },
] as const;
