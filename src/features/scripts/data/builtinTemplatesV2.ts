import type { UserScript } from "../types/script.types";

export interface ScriptTemplateEntry {
  template: UserScript;
  category: string;
}

const BASE_TIME = 1710000000000;

function makeTemplate(
  id: string,
  category: string,
  spec: Omit<
    UserScript,
    "schemaVersion" | "id" | "folderId" | "order" | "createdAt" | "updatedAt"
  >,
): ScriptTemplateEntry {
  return {
    category,
    template: {
      schemaVersion: 2,
      id,
      folderId: null,
      order: 0,
      author: "Scripta",
      version: "2.0.0",
      pinned: false,
      permissions: { network: false },
      ...spec,
      createdAt: BASE_TIME,
      updatedAt: BASE_TIME,
    },
  };
}

export const BUILTIN_TEMPLATES_V2: readonly ScriptTemplateEntry[] = [
  // Text Processing
  makeTemplate("tpl_v2_text_formatter", "Text Processing", {
    name: "Text Formatter",
    description:
      "Trims, deduplicates, sorts, and optionally capitalizes lines.",
    target: "tab",
    inputs: [
      {
        name: "sortOrder",
        label: "Sort Direction",
        type: "dropdown",
        options: ["Ascending", "Descending", "None"],
        defaultValue: "Ascending",
      },
      {
        name: "removeDups",
        label: "Remove Duplicate Lines",
        type: "boolean",
        defaultValue: true,
      },
      {
        name: "doCapitalize",
        label: "Capitalize Words",
        type: "boolean",
        defaultValue: false,
      },
    ],
    code: `async function run(inputs, context) {
  let text = context.targetText;
  if (!text) throw new Error("No text available to format.");

  text = context.utils.trimLines(text);
  if (inputs.removeDups) {
    text = context.utils.removeDuplicateLines(text);
  }
  if (inputs.sortOrder !== "None") {
    text = context.utils.sortLines(text, inputs.sortOrder === "Descending", true);
  }
  if (inputs.doCapitalize) {
    text = context.utils.capitalize(text);
  }

  context.log("Formatted", text.split(/\\r?\\n/).length, "lines.");
  context.createTab("Formatted Output", text);
}`,
  }),
  makeTemplate("tpl_v2_insert_separator", "Text Processing", {
    name: "Insert Separator",
    description:
      "Inserts a custom delimiter after every character or word (undoable in selection).",
    target: "selection",
    inputs: [
      {
        name: "separator",
        label: "Separator",
        type: "string",
        defaultValue: "-",
        required: true,
      },
      {
        name: "insertMode",
        label: "Insertion Unit",
        type: "dropdown",
        options: ["Every Character", "Every Word"],
        defaultValue: "Every Character",
      },
    ],
    code: `async function run(inputs, context) {
  const source = context.selectedText || context.currentTab?.content || "";
  if (!source) throw new Error("Select text or open a non-empty tab.");

  const result = context.utils.insertSeparator(source, inputs.separator, inputs.insertMode);
  if (context.selectedText) {
    context.replaceSelection(result);
  } else {
    context.createTab("Separator Output", result);
  }
}`,
  }),
  makeTemplate("tpl_v2_markdown_table", "Text Processing", {
    name: "Markdown Table Generator",
    description:
      "Converts CSV or delimiter-separated rows into a GitHub Markdown table.",
    target: "tab",
    inputs: [
      {
        name: "delimiter",
        label: "Column Separator",
        type: "string",
        defaultValue: ",",
      },
    ],
    code: `async function run(inputs, context) {
  const text = context.targetText.trim();
  if (!text) throw new Error("No rows found to convert.");

  const sep = inputs.delimiter || ",";
  const lines = text.split(/\\r?\\n/).filter(Boolean);
  const rows = lines.map((line) => line.split(sep).map((cell) => cell.trim()));
  const header = rows[0];
  const divider = header.map(() => "---");

  const table = [
    "| " + header.join(" | ") + " |",
    "| " + divider.join(" | ") + " |",
    ...rows.slice(1).map((r) => "| " + r.join(" | ") + " |"),
  ].join("\\n");

  context.createTab("table.md", table, { language: "markdown" });
}`,
  }),
  makeTemplate("tpl_v2_case_converter", "Text Processing", {
    name: "Case Converter",
    description:
      "Converts selection into UPPERCASE, lowercase, Title Case, camelCase, snake_case, or kebab-case.",
    target: "selection",
    inputs: [
      {
        name: "targetCase",
        label: "Target Case",
        type: "dropdown",
        options: [
          "UPPERCASE",
          "lowercase",
          "Title Case",
          "camelCase",
          "PascalCase",
          "snake_case",
          "kebab-case",
          "CONSTANT_CASE",
        ],
        defaultValue: "camelCase",
      },
    ],
    code: `async function run(inputs, context) {
  const source = context.selectedText || context.currentTab?.content || "";
  if (!source) throw new Error("No text selected.");

  const converted = context.utils.convertCase(source, inputs.targetCase);
  if (context.selectedText) {
    context.replaceSelection(converted);
  } else {
    context.createTab("Case Output", converted);
  }
}`,
  }),
  makeTemplate("tpl_v2_line_filter", "Text Processing", {
    name: "Line Filter (Regex)",
    description: "Filters lines matching or excluding a regular expression.",
    target: "tab",
    inputs: [
      {
        name: "pattern",
        label: "Regex Pattern",
        type: "string",
        defaultValue: "error|warn",
        required: true,
      },
      {
        name: "invert",
        label: "Invert Match (Remove matching lines)",
        type: "boolean",
        defaultValue: false,
      },
    ],
    code: `async function run(inputs, context) {
  if (!context.targetText) throw new Error("Active tab is empty.");
  const filtered = context.utils.filterLines(context.targetText, inputs.pattern, inputs.invert);
  context.log("Filtered lines:", filtered ? filtered.split(/\\r?\\n/).length : 0);
  context.createTab("Filtered Output", filtered);
}`,
  }),

  // Data Conversion
  makeTemplate("tpl_v2_csv_to_json", "Data Conversion", {
    name: "CSV to JSON Converter",
    description: "Parses CSV text into a pretty-printed JSON array.",
    target: "tab",
    inputs: [
      {
        name: "delimiter",
        label: "CSV Delimiter",
        type: "string",
        defaultValue: ",",
        required: true,
      },
    ],
    code: `async function run(inputs, context) {
  if (!context.targetText) throw new Error("No CSV data found.");
  const output = context.utils.csvToJson(context.targetText, inputs.delimiter || ",");
  context.createTab("data.json", output, { language: "json" });
}`,
  }),
  makeTemplate("tpl_v2_json_to_csv", "Data Conversion", {
    name: "JSON to CSV Converter",
    description: "Flattens a JSON array of objects into CSV format.",
    target: "tab",
    inputs: [
      {
        name: "delimiter",
        label: "CSV Delimiter",
        type: "string",
        defaultValue: ",",
        required: true,
      },
    ],
    code: `async function run(inputs, context) {
  if (!context.targetText) throw new Error("No JSON data found.");
  const output = context.utils.jsonToCsv(context.targetText, inputs.delimiter || ",");
  context.createTab("data.csv", output, { language: "csv" });
}`,
  }),
  makeTemplate("tpl_v2_color_converter", "Data Conversion", {
    name: "Color Code Converter",
    description: "Converts HEX color codes into RGB, RGBA, or HSL.",
    target: "selection",
    inputs: [
      {
        name: "targetFormat",
        label: "Target Format",
        type: "dropdown",
        options: ["RGB", "RGBA", "HSL"],
        defaultValue: "RGB",
      },
    ],
    code: `async function run(inputs, context) {
  const raw = (context.selectedText || context.currentTab?.content || "").trim();
  if (!raw) throw new Error("Select a HEX color (e.g. #10b981).");

  const converted = context.utils.colorConvert(raw, inputs.targetFormat);
  if (context.selectedText) {
    context.replaceSelection(converted);
  } else {
    context.createTab("color.txt", converted);
  }
}`,
  }),
  makeTemplate("tpl_v2_json_formatter", "Data Conversion", {
    name: "JSON Formatter & Minifier",
    description: "Prettifies (2/4 spaces) or minifies JSON in the active tab.",
    target: "tab",
    inputs: [
      {
        name: "operation",
        label: "Operation",
        type: "dropdown",
        options: ["Prettify (2 spaces)", "Prettify (4 spaces)", "Minify"],
        defaultValue: "Prettify (2 spaces)",
      },
    ],
    code: `async function run(inputs, context) {
  if (!context.targetText) throw new Error("Active tab has no JSON text.");

  const result =
    inputs.operation === "Minify"
      ? context.utils.jsonMinify(context.targetText)
      : context.utils.jsonPrettify(
          context.targetText,
          inputs.operation === "Prettify (4 spaces)" ? 4 : 2,
        );
  context.createTab("formatted.json", result, { language: "json" });
}`,
  }),

  // Encoding & Security
  makeTemplate("tpl_v2_base64", "Encoding & Security", {
    name: "Base64 Encoder / Decoder",
    description: "Encodes or decodes UTF-8 text to/from Base64.",
    target: "tab",
    inputs: [
      {
        name: "mode",
        label: "Mode",
        type: "dropdown",
        options: ["Encode", "Decode"],
        defaultValue: "Encode",
      },
    ],
    code: `async function run(inputs, context) {
  if (!context.targetText) throw new Error("No text available.");
  const result =
    inputs.mode === "Decode"
      ? context.utils.base64Decode(context.targetText.trim())
      : context.utils.base64Encode(context.targetText);
  context.createTab(inputs.mode === "Decode" ? "Base64 Decoded" : "Base64 Encoded", result);
}`,
  }),
  makeTemplate("tpl_v2_url_codec", "Encoding & Security", {
    name: "URL Component Encoder / Decoder",
    description: "Encodes or decodes URI components directly in selection.",
    target: "selection",
    inputs: [
      {
        name: "mode",
        label: "Action",
        type: "dropdown",
        options: ["Encode", "Decode"],
        defaultValue: "Encode",
      },
    ],
    code: `async function run(inputs, context) {
  const source = context.selectedText || context.currentTab?.content || "";
  if (!source) throw new Error("No text selected.");
  const result = context.utils.urlEncodeDecode(source, inputs.mode === "Decode");
  if (context.selectedText) {
    context.replaceSelection(result);
  } else {
    context.createTab("URL Codec Output", result);
  }
}`,
  }),
  makeTemplate("tpl_v2_html_entities", "Encoding & Security", {
    name: "HTML Entity Encoder / Decoder",
    description: "Escapes or unescapes HTML entities in selection or active tab.",
    target: "selection",
    inputs: [
      {
        name: "mode",
        label: "Action",
        type: "dropdown",
        options: ["Escape", "Unescape"],
        defaultValue: "Escape",
      },
    ],
    code: `async function run(inputs, context) {
  const source = context.selectedText || context.currentTab?.content || "";
  if (!source) throw new Error("No text selected.");
  const result = context.utils.htmlEntities(source, inputs.mode === "Unescape");
  if (context.selectedText) {
    context.replaceSelection(result);
  } else {
    context.createTab("HTML Entities Output", result);
  }
}`,
  }),
  makeTemplate("tpl_v2_xor_cipher", "Encoding & Security", {
    name: "Password XOR Cipher",
    description: "Lightweight password-based XOR obfuscation in Base64.",
    target: "tab",
    inputs: [
      {
        name: "password",
        label: "Passphrase",
        type: "string",
        required: true,
      },
      {
        name: "mode",
        label: "Action",
        type: "dropdown",
        options: ["Encrypt", "Decrypt"],
        defaultValue: "Encrypt",
      },
    ],
    code: `async function run(inputs, context) {
  if (!context.targetText) throw new Error("No text found.");
  const isDecrypt = inputs.mode === "Decrypt";
  const result = context.utils.xorCipher(context.targetText, inputs.password, isDecrypt);
  context.createTab(isDecrypt ? "Decrypted Text" : "Encrypted Text", result);
}`,
  }),
];
