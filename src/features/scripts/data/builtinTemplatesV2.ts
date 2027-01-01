import type { UserScript } from "../types/script.types";

export interface ScriptTemplateEntry {
  template: UserScript;
  category: string;
  emoji: string;
}

export const TEMPLATE_CATEGORY_EMOJIS: Record<string, string> = {
  "Text Processing": "📝",
  "Data Conversion": "🔄",
  "Math & Numbers": "🧮",
  "Encoding & Security": "🔐",
  "Everyday Tools": "🧰",
};

const BASE_TIME = 1710000000000;

function makeTemplate(
  id: string,
  category: string,
  emoji: string,
  spec: Omit<
    UserScript,
    "schemaVersion" | "id" | "folderId" | "order" | "createdAt" | "updatedAt"
  >,
): ScriptTemplateEntry {
  return {
    category,
    emoji,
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
  makeTemplate("tpl_v2_text_formatter", "Text Processing", "✨", {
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
    sampleTest: {
      input: "  banana\napple\nbanana\ncherry  ",
      inputs: { sortOrder: "Ascending", removeDups: true, doCapitalize: false },
      output: "apple\nbanana\ncherry",
    },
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
  makeTemplate("tpl_v2_insert_separator", "Text Processing", "➖", {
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
    sampleTest: {
      input: "Scripta",
      inputs: { separator: "-", insertMode: "Every Character" },
      output: "S-c-r-i-p-t-a",
    },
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
  makeTemplate("tpl_v2_markdown_table", "Text Processing", "📊", {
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
    sampleTest: {
      input: "Name,Role\nAlice,Dev\nBob,QA",
      inputs: { delimiter: "," },
      output: "| Name | Role |\n| --- | --- |\n| Alice | Dev |\n| Bob | QA |",
    },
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
  makeTemplate("tpl_v2_case_converter", "Text Processing", "🔠", {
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
    sampleTest: {
      input: "hello world example",
      inputs: { targetCase: "camelCase" },
      output: "helloWorldExample",
    },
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
  makeTemplate("tpl_v2_line_filter", "Text Processing", "🔍", {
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
    sampleTest: {
      input: "INFO started\nWARN low memory\nERROR timeout",
      inputs: { pattern: "error|warn", invert: false },
      output: "WARN low memory\nERROR timeout",
    },
    code: `async function run(inputs, context) {
  if (!context.targetText) throw new Error("Active tab is empty.");
  const filtered = context.utils.filterLines(context.targetText, inputs.pattern, inputs.invert);
  context.log("Filtered lines:", filtered ? filtered.split(/\\r?\\n/).length : 0);
  context.createTab("Filtered Output", filtered);
}`,
  }),

  // Data Conversion
  makeTemplate("tpl_v2_csv_to_json", "Data Conversion", "📋", {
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
    sampleTest: {
      input: "name,role\nAlice,Dev\nBob,Designer",
      inputs: { delimiter: "," },
      output: '[\n  {\n    "name": "Alice",\n    "role": "Dev"\n  },\n  {\n    "name": "Bob",\n    "role": "Designer"\n  }\n]',
    },
    code: `async function run(inputs, context) {
  if (!context.targetText) throw new Error("No CSV data found.");
  const output = context.utils.csvToJson(context.targetText, inputs.delimiter || ",");
  context.createTab("data.json", output, { language: "json" });
}`,
  }),
  makeTemplate("tpl_v2_json_to_csv", "Data Conversion", "📈", {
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
    sampleTest: {
      input: '[{"name":"Alice","role":"Dev"}]',
      inputs: { delimiter: "," },
      output: "name,role\nAlice,Dev",
    },
    code: `async function run(inputs, context) {
  if (!context.targetText) throw new Error("No JSON data found.");
  const output = context.utils.jsonToCsv(context.targetText, inputs.delimiter || ",");
  context.createTab("data.csv", output, { language: "csv" });
}`,
  }),
  makeTemplate("tpl_v2_color_converter", "Data Conversion", "🎨", {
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
    sampleTest: {
      input: "#10b981",
      inputs: { targetFormat: "RGB" },
      output: "rgb(16, 185, 129)",
    },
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
  makeTemplate("tpl_v2_json_formatter", "Data Conversion", "🧩", {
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
    sampleTest: {
      input: '{"name":"Scripta","v":2}',
      inputs: { operation: "Prettify (2 spaces)" },
      output: '{\n  "name": "Scripta",\n  "v": 2\n}',
    },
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
  makeTemplate("tpl_v2_base64", "Encoding & Security", "🔢", {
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
    sampleTest: {
      input: "Hello Scripta!",
      inputs: { mode: "Encode" },
      output: "SGVsbG8gU2NyaXB0YSE=",
    },
    code: `async function run(inputs, context) {
  if (!context.targetText) throw new Error("No text available.");
  const result =
    inputs.mode === "Decode"
      ? context.utils.base64Decode(context.targetText.trim())
      : context.utils.base64Encode(context.targetText);
  context.createTab(inputs.mode === "Decode" ? "Base64 Decoded" : "Base64 Encoded", result);
}`,
  }),
  makeTemplate("tpl_v2_url_codec", "Encoding & Security", "🔗", {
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
    sampleTest: {
      input: "hello world & café",
      inputs: { mode: "Encode" },
      output: "hello%20world%20%26%20caf%C3%A9",
    },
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
  makeTemplate("tpl_v2_html_entities", "Encoding & Security", "🏷️", {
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
    sampleTest: {
      input: '<div class="app">A & B</div>',
      inputs: { mode: "Escape" },
      output: "&lt;div class=&quot;app&quot;&gt;A &amp; B&lt;/div&gt;",
    },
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
  makeTemplate("tpl_v2_xor_cipher", "Encoding & Security", "🔒", {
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
    sampleTest: {
      input: "secret message",
      inputs: { password: "key", mode: "Encrypt" },
      output: "<Base64 XOR ciphertext>",
    },
    code: `async function run(inputs, context) {
  if (!context.targetText) throw new Error("No text found.");
  const isDecrypt = inputs.mode === "Decrypt";
  const result = context.utils.xorCipher(context.targetText, inputs.password, isDecrypt);
  context.createTab(isDecrypt ? "Decrypted Text" : "Encrypted Text", result);
}`,
  }),

  // Everyday Writing & Cleanup (Text Processing)
  makeTemplate("tpl_v2_word_counter", "Text Processing", "📏", {
    name: "Word & Reading Time Counter",
    description:
      "Counts words, characters, lines, paragraphs, and estimated reading time (1-click).",
    target: "tab",
    inputs: [],
    sampleTest: {
      input: "Hello world!\nThis is a sample note.",
      output: "# Text Statistics\n\n- **Words:** 7\n- **Lines:** 2\n- **Estimated Reading Time:** ~1 min (200 wpm)",
    },
    code: `async function run(inputs, context) {
  const text = context.targetText || "";
  const trimmed = text.trim();
  const words = trimmed ? trimmed.split(/\\s+/).length : 0;
  const charsWithSpaces = text.length;
  const charsNoSpaces = text.replace(/\\s/g, "").length;
  const lines = text ? text.split(/\\r?\\n/).length : 0;
  const paragraphs = trimmed ? trimmed.split(/(?:\\r?\\n){2,}/).filter((p) => p.trim()).length : 0;
  const readingMinutes = Math.max(1, Math.ceil(words / 200));

  const report = [
    "# Text Statistics",
    "",
    "- **Words:** " + words.toLocaleString(),
    "- **Characters (with spaces):** " + charsWithSpaces.toLocaleString(),
    "- **Characters (no spaces):** " + charsNoSpaces.toLocaleString(),
    "- **Lines:** " + lines.toLocaleString(),
    "- **Paragraphs:** " + paragraphs.toLocaleString(),
    "- **Estimated Reading Time:** ~" + readingMinutes + " min (200 wpm)",
  ].join("\\n");

  context.log("Words:", words, "| Reading time: ~" + readingMinutes + " min");
  context.createTab("text-stats.md", report, { language: "markdown" });
}`,
  }),
  makeTemplate("tpl_v2_clean_copy", "Text Processing", "🧹", {
    name: "Clean Extra Spaces & Blank Lines",
    description:
      "Removes extra blank lines and collapses repeated spaces — great for pasted PDF/web text (1-click).",
    target: "tab",
    inputs: [],
    sampleTest: {
      input: "Hello    world\n\n\n\nSecond   line  ",
      output: "Hello world\n\nSecond line",
    },
    code: `async function run(inputs, context) {
  const text = context.targetText;
  if (!text) throw new Error("No text available to clean.");

  const cleaned = text
    .split(/\\r?\\n/)
    .map((line) => line.replace(/[ \\t]+/g, " ").trim())
    .join("\\n")
    .replace(/\\n{3,}/g, "\\n\\n")
    .trim();

  context.log("Removed", text.length - cleaned.length, "extra characters.");
  context.replaceCurrentTab(cleaned);
}`,
  }),
  makeTemplate("tpl_v2_line_prefix_number", "Text Processing", "☑️", {
    name: "Add Line Numbers / Prefix / Checklist",
    description:
      "Turns lines into numbered lists, Markdown checklists, or wraps each line with prefix/suffix.",
    target: "tab",
    inputs: [
      {
        name: "style",
        label: "Format Style",
        type: "dropdown",
        options: [
          "Numbered (1. )",
          "Checklist (- [ ] )",
          "Bullet (- )",
          "Custom Prefix/Suffix",
        ],
        defaultValue: "Numbered (1. )",
      },
      {
        name: "prefix",
        label: "Custom Prefix",
        type: "string",
        defaultValue: "",
      },
      {
        name: "suffix",
        label: "Custom Suffix",
        type: "string",
        defaultValue: "",
      },
      {
        name: "skipEmpty",
        label: "Skip Empty Lines",
        type: "boolean",
        defaultValue: true,
      },
    ],
    sampleTest: {
      input: "Buy milk\nWrite tests\nShip release",
      inputs: { style: "Checklist (- [ ] )", skipEmpty: true },
      output: "- [ ] Buy milk\n- [ ] Write tests\n- [ ] Ship release",
    },
    code: `async function run(inputs, context) {
  if (!context.targetText) throw new Error("No text found.");
  const lines = context.targetText.split(/\\r?\\n/);
  let counter = 1;

  const formatted = lines.map((line) => {
    if (inputs.skipEmpty && !line.trim()) return line;
    switch (inputs.style) {
      case "Numbered (1. )":
        return counter++ + ". " + line;
      case "Checklist (- [ ] )":
        return "- [ ] " + line;
      case "Bullet (- )":
        return "- " + line;
      default:
        return (inputs.prefix || "") + line + (inputs.suffix || "");
    }
  });

  context.replaceCurrentTab(formatted.join("\\n"));
}`,
  }),
  makeTemplate("tpl_v2_reverse_shuffle_lines", "Text Processing", "🔀", {
    name: "Reverse / Shuffle Lines",
    description:
      "Reverses line order or randomly shuffles a list (great for draws and quizzes).",
    target: "tab",
    inputs: [
      {
        name: "mode",
        label: "Order Mode",
        type: "dropdown",
        options: ["Reverse Lines", "Shuffle Randomly"],
        defaultValue: "Shuffle Randomly",
      },
      {
        name: "dropEmpty",
        label: "Ignore Empty Lines",
        type: "boolean",
        defaultValue: true,
      },
    ],
    sampleTest: {
      input: "first\nsecond\nthird",
      inputs: { mode: "Reverse Lines", dropEmpty: true },
      output: "third\nsecond\nfirst",
    },
    code: `async function run(inputs, context) {
  if (!context.targetText) throw new Error("No lines to reorder.");
  let lines = context.targetText.split(/\\r?\\n/);
  if (inputs.dropEmpty) {
    lines = lines.filter((line) => line.trim().length > 0);
  }

  if (inputs.mode === "Reverse Lines") {
    lines.reverse();
  } else {
    for (let i = lines.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = lines[i];
      lines[i] = lines[j];
      lines[j] = tmp;
    }
  }

  context.log("Reordered", lines.length, "lines.");
  context.createTab("reordered-lines.txt", lines.join("\\n"));
}`,
  }),
  makeTemplate("tpl_v2_extract_items", "Text Processing", "📧", {
    name: "Extract Emails / URLs / Numbers",
    description:
      "Pulls all email addresses, web links, or numbers out of a document into a clean list.",
    target: "tab",
    inputs: [
      {
        name: "itemType",
        label: "Extract Type",
        type: "dropdown",
        options: ["Emails", "URLs", "Numbers"],
        defaultValue: "Emails",
      },
      {
        name: "deduplicate",
        label: "Remove Duplicates",
        type: "boolean",
        defaultValue: true,
      },
    ],
    sampleTest: {
      input: "Contact a@example.com or b@test.vn (dup: a@example.com)",
      inputs: { itemType: "Emails", deduplicate: true },
      output: "a@example.com\nb@test.vn",
    },
    code: `async function run(inputs, context) {
  const text = context.targetText;
  if (!text) throw new Error("No text to scan.");

  let pattern;
  if (inputs.itemType === "Emails") {
    pattern = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}/g;
  } else if (inputs.itemType === "URLs") {
    pattern = /https?:\\/\\/[^\\s"'<>()]+/g;
  } else {
    pattern = /-?\\d+(?:[.,]\\d+)?/g;
  }

  const matches = text.match(pattern) || [];
  const results = inputs.deduplicate ? Array.from(new Set(matches)) : matches;
  context.log("Found", results.length, inputs.itemType.toLowerCase() + ".");
  context.createTab("extracted-" + inputs.itemType.toLowerCase() + ".txt", results.join("\\n"));
}`,
  }),
  makeTemplate("tpl_v2_slug_vietnamese", "Text Processing", "🌐", {
    name: "Slug Generator (Vietnamese-safe)",
    description:
      "Converts titles (including Vietnamese accents and đ/Đ) into SEO-friendly URL slugs (1-click).",
    target: "selection",
    inputs: [],
    sampleTest: {
      input: "Hướng dẫn sử dụng Scripta đẹp mắt!",
      output: "huong-dan-su-dung-scripta-dep-mat",
    },
    code: `async function run(inputs, context) {
  const source = context.selectedText || context.currentTab?.content || "";
  if (!source.trim()) throw new Error("Select a title or open a non-empty tab.");

  const slug = source
    .split(/\\r?\\n/)
    .map((line) => context.utils.slugify(line))
    .join("\\n");

  if (context.selectedText) {
    context.replaceSelection(slug);
  } else {
    context.createTab("slugs.txt", slug);
  }
}`,
  }),

  // Everyday Tools
  makeTemplate("tpl_v2_password_generator", "Everyday Tools", "🔑", {
    name: "Random Password Generator",
    description:
      "Generates strong random passwords using Web Crypto API (no open tab required).",
    target: "none",
    inputs: [
      {
        name: "length",
        label: "Password Length",
        type: "int",
        defaultValue: 16,
      },
      {
        name: "count",
        label: "How Many",
        type: "int",
        defaultValue: 5,
      },
      {
        name: "includeSymbols",
        label: "Include Symbols (!@#$...)",
        type: "boolean",
        defaultValue: true,
      },
    ],
    sampleTest: {
      input: "",
      inputs: { length: 16, count: 2, includeSymbols: true },
      output: "k9#Vp2$mLx!8qR4w\nZ7@nT3%bYc&5sF1d",
    },
    code: `async function run(inputs, context) {
  const length = Math.max(6, Math.min(128, Number(inputs.length) || 16));
  const count = Math.max(1, Math.min(100, Number(inputs.count) || 5));
  const baseChars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  const symbols = "!@#$%^&*()-_=+[]{};:,.?";
  const charset = inputs.includeSymbols ? baseChars + symbols : baseChars;

  const list = [];
  for (let n = 0; n < count; n++) {
    const bytes = new Uint32Array(length);
    crypto.getRandomValues(bytes);
    let pw = "";
    for (let i = 0; i < length; i++) {
      pw += charset[bytes[i] % charset.length];
    }
    list.push(pw);
  }

  context.log("Generated", count, "passwords of length", length + ".");
  context.createTab("passwords.txt", list.join("\\n"));
}`,
  }),
  makeTemplate("tpl_v2_uuid_generator", "Everyday Tools", "🆔", {
    name: "UUID v4 Generator",
    description: "Generates a batch of random RFC-4122 UUID v4 identifiers.",
    target: "none",
    inputs: [
      {
        name: "count",
        label: "Count",
        type: "int",
        defaultValue: 10,
      },
      {
        name: "uppercase",
        label: "Uppercase",
        type: "boolean",
        defaultValue: false,
      },
    ],
    sampleTest: {
      input: "",
      inputs: { count: 2, uppercase: false },
      output: "550e8400-e29b-41d4-a716-446655440000\n9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
    },
    code: `async function run(inputs, context) {
  const count = Math.max(1, Math.min(500, Number(inputs.count) || 10));
  const items = [];
  for (let i = 0; i < count; i++) {
    const id = crypto.randomUUID();
    items.push(inputs.uppercase ? id.toUpperCase() : id);
  }
  context.createTab("uuids.txt", items.join("\\n"));
}`,
  }),
  makeTemplate("tpl_v2_timestamp_converter", "Everyday Tools", "⏰", {
    name: "Timestamp & Date Converter",
    description:
      "Converts Unix timestamps ↔ readable dates, or outputs current time if empty (1-click).",
    target: "selection",
    inputs: [],
    sampleTest: {
      input: "1700000000",
      output: "ISO:   2023-11-14T22:13:20.000Z\nUnix (s):  1700000000\nUnix (ms): 1700000000000",
    },
    code: `async function run(inputs, context) {
  const raw = (context.selectedText || "").trim();
  const formatDate = (date) => [
    "Local: " + date.toLocaleString(),
    "ISO:   " + date.toISOString(),
    "Unix (s):  " + Math.floor(date.getTime() / 1000),
    "Unix (ms): " + date.getTime(),
  ].join("\\n");

  if (!raw) {
    context.createTab("current-time.txt", formatDate(new Date()));
    return;
  }

  let date;
  if (/^\\d+$/.test(raw)) {
    const num = Number(raw);
    date = new Date(raw.length <= 10 ? num * 1000 : num);
  } else {
    date = new Date(raw);
  }

  if (Number.isNaN(date.getTime())) {
    throw new Error("Could not parse date or Unix timestamp: " + raw);
  }

  context.createTab("converted-time.txt", formatDate(date));
}`,
  }),
  makeTemplate("tpl_v2_markdown_toc", "Everyday Tools", "📑", {
    name: "Markdown Table of Contents",
    description:
      "Extracts Markdown headings (#, ##, ###) into a nested clickable Table of Contents (1-click).",
    target: "tab",
    inputs: [],
    sampleTest: {
      input: "# Guide\n## Install\n### CLI",
      output: "## Table of Contents\n\n- [Guide](#guide)\n  - [Install](#install)\n    - [CLI](#cli)",
    },
    code: `async function run(inputs, context) {
  if (!context.targetText) throw new Error("No Markdown content found.");
  const lines = context.targetText.split(/\\r?\\n/);
  const tocLines = [];
  let inCodeBlock = false;

  for (const line of lines) {
    if (line.trim().startsWith("\`\`\`")) {
      inCodeBlock = !inCodeBlock;
      continue;
    }
    if (inCodeBlock) continue;
    const match = /^(#{1,6})\\s+(.+)$/.exec(line.trim());
    if (!match) continue;
    const level = match[1].length;
    const title = match[2].trim();
    const anchor = context.utils.slugify(title);
    const indent = "  ".repeat(level - 1);
    tocLines.push(indent + "- [" + title + "](#" + anchor + ")");
  }

  if (tocLines.length === 0) {
    throw new Error("No Markdown headings found.");
  }

  context.log("Extracted", tocLines.length, "headings.");
  context.createTab("toc.md", "## Table of Contents\\n\\n" + tocLines.join("\\n"), {
    language: "markdown",
  });
}`,
  }),
  makeTemplate("tpl_v2_batch_replace", "Everyday Tools", "🔁", {
    name: "Batch Find & Replace",
    description:
      "Replaces multiple pairs at once using rules formatted as old => new (one per line).",
    target: "tab",
    inputs: [
      {
        name: "rules",
        label: "Replacement Rules (old => new)",
        type: "text",
        defaultValue: "foo => bar\nhello => hi",
        required: true,
        description: "One rule per line separated by =>",
      },
      {
        name: "caseSensitive",
        label: "Case Sensitive",
        type: "boolean",
        defaultValue: true,
      },
    ],
    sampleTest: {
      input: "foo says hello to foo",
      inputs: { rules: "foo => bar\nhello => hi", caseSensitive: true },
      output: "bar says hi to bar",
    },
    code: `async function run(inputs, context) {
  let text = context.targetText;
  if (!text) throw new Error("Active tab is empty.");

  const ruleLines = String(inputs.rules || "")
    .split(/\\r?\\n/)
    .map((line) => line.trim())
    .filter((line) => line.includes("=>"));

  if (ruleLines.length === 0) {
    throw new Error("Add at least one rule formatted as: old => new");
  }

  const escapeRegex = (s) => s.replace(/[.*+?^\${}()|[\\]\\\\]/g, "\\\\$&");
  const flags = inputs.caseSensitive ? "g" : "gi";
  let totalReplacements = 0;

  for (const line of ruleLines) {
    const idx = line.indexOf("=>");
    const from = line.slice(0, idx).trim();
    const to = line.slice(idx + 2).trim();
    if (!from) continue;
    const regex = new RegExp(escapeRegex(from), flags);
    text = text.replace(regex, () => {
      totalReplacements++;
      return to;
    });
  }

  context.log("Applied", ruleLines.length, "rule(s),", totalReplacements, "replacement(s).");
  context.replaceCurrentTab(text);
}`,
  }),

  // Math & Numbers (5)
  makeTemplate("tpl_v2_base_converter", "Math & Numbers", "🔢", {
    name: "Base Converter (BIN / OCT / DEC / HEX)",
    description:
      "Converts integers between binary, octal, decimal, and hexadecimal (supports BigInt).",
    target: "selection",
    inputs: [
      {
        name: "fromBase",
        label: "From Base",
        type: "dropdown",
        options: ["10 (DEC)", "16 (HEX)", "2 (BIN)", "8 (OCT)"],
        defaultValue: "10 (DEC)",
      },
      {
        name: "toBase",
        label: "To Base",
        type: "dropdown",
        options: ["16 (HEX)", "2 (BIN)", "10 (DEC)", "8 (OCT)"],
        defaultValue: "16 (HEX)",
      },
    ],
    sampleTest: {
      input: "255",
      inputs: { fromBase: "10 (DEC)", toBase: "16 (HEX)" },
      output: "FF",
    },
    code: `async function run(inputs, context) {
  const raw = (context.selectedText || context.currentTab?.content || "").trim();
  if (!raw) throw new Error("Enter or select a number to convert.");

  const from = parseInt(String(inputs.fromBase), 10) || 10;
  const to = parseInt(String(inputs.toBase), 10) || 16;
  const result = raw
    .split(/\\r?\\n/)
    .map((line) => (line.trim() ? context.utils.convertBase(line.trim(), from, to) : ""))
    .join("\\n");

  if (context.selectedText) {
    context.replaceSelection(result);
  } else {
    context.createTab("base-converted.txt", result);
  }
}`,
  }),
  makeTemplate("tpl_v2_number_stats", "Math & Numbers", "📉", {
    name: "Column Number Statistics",
    description:
      "Scans all numbers in the active tab and reports count, sum, average, min, max, and median (1-click).",
    target: "tab",
    inputs: [],
    sampleTest: {
      input: "10\n20\n30\n40",
      output: "# Number Statistics\n\n- **Count:** 4\n- **Sum:** 100\n- **Average:** 25\n- **Min:** 10\n- **Max:** 40\n- **Median:** 25",
    },
    code: `async function run(inputs, context) {
  if (!context.targetText) throw new Error("No text found to analyze.");
  const stats = context.utils.numberStats(context.targetText);
  if (stats.count === 0) throw new Error("No numbers found in the active tab.");

  const report = [
    "# Number Statistics",
    "",
    "- **Count:** " + stats.count.toLocaleString(),
    "- **Sum:** " + context.utils.formatNumber(stats.sum),
    "- **Average:** " + context.utils.formatNumber(stats.avg),
    "- **Min:** " + context.utils.formatNumber(stats.min),
    "- **Max:** " + context.utils.formatNumber(stats.max),
    "- **Median:** " + context.utils.formatNumber(stats.median),
  ].join("\\n");

  context.log("Analyzed", stats.count, "numbers.");
  context.createTab("number-stats.md", report, { language: "markdown" });
}`,
  }),
  makeTemplate("tpl_v2_bytes_formatter", "Math & Numbers", "💾", {
    name: "Bytes Formatter (B / KB / MB / GB)",
    description:
      "Converts raw byte counts into human-readable file sizes line by line.",
    target: "selection",
    inputs: [
      {
        name: "decimals",
        label: "Decimal Places",
        type: "int",
        defaultValue: 2,
      },
    ],
    sampleTest: {
      input: "1536\n1048576",
      inputs: { decimals: 2 },
      output: "1.5 KB\n1 MB",
    },
    code: `async function run(inputs, context) {
  const source = (context.selectedText || context.currentTab?.content || "").trim();
  if (!source) throw new Error("Select or enter byte values to format.");

  const decimals = Math.max(0, Math.min(6, Number(inputs.decimals) ?? 2));
  const result = source
    .split(/\\r?\\n/)
    .map((line) => (line.trim() ? context.utils.formatBytes(line.trim(), decimals) : ""))
    .join("\\n");

  if (context.selectedText) {
    context.replaceSelection(result);
  } else {
    context.createTab("formatted-bytes.txt", result);
  }
}`,
  }),
  makeTemplate("tpl_v2_unit_converter", "Math & Numbers", "📐", {
    name: "Unit Converter (Length / Mass / Temp)",
    description:
      "Converts length (mm..mi), mass (mg..lb), and temperature (c/f/k) values.",
    target: "selection",
    inputs: [
      {
        name: "fromUnit",
        label: "From Unit (e.g. km, kg, c)",
        type: "string",
        defaultValue: "c",
        required: true,
      },
      {
        name: "toUnit",
        label: "To Unit (e.g. mi, lb, f)",
        type: "string",
        defaultValue: "f",
        required: true,
      },
    ],
    sampleTest: {
      input: "100",
      inputs: { fromUnit: "c", toUnit: "f" },
      output: "212",
    },
    code: `async function run(inputs, context) {
  const raw = (context.selectedText || context.currentTab?.content || "").trim();
  if (!raw) throw new Error("Select or enter a numeric value.");

  const result = raw
    .split(/\\r?\\n/)
    .map((line) =>
      line.trim()
        ? String(context.utils.convertUnit(line.trim(), inputs.fromUnit, inputs.toUnit))
        : "",
    )
    .join("\\n");

  if (context.selectedText) {
    context.replaceSelection(result);
  } else {
    context.createTab("converted-unit.txt", result);
  }
}`,
  }),
  makeTemplate("tpl_v2_roman_converter", "Math & Numbers", "🏛️", {
    name: "Roman Numeral Converter",
    description:
      "Converts between integers (1–3999) and Roman numerals both ways (1-click).",
    target: "selection",
    inputs: [],
    sampleTest: {
      input: "2026",
      output: "MMXXVI",
    },
    code: `async function run(inputs, context) {
  const raw = (context.selectedText || context.currentTab?.content || "").trim();
  if (!raw) throw new Error("Select or enter a number or Roman numeral.");

  const result = raw
    .split(/\\r?\\n/)
    .map((line) => (line.trim() ? String(context.utils.romanConvert(line.trim())) : ""))
    .join("\\n");

  if (context.selectedText) {
    context.replaceSelection(result);
  } else {
    context.createTab("roman-output.txt", result);
  }
}`,
  }),

  // Data Conversion (+2)
  makeTemplate("tpl_v2_json_transform", "Data Conversion", "🗂️", {
    name: "JSON Sort Keys / Flatten / Unflatten",
    description:
      "Sorts object keys recursively, flattens nested JSON to dot-notation, or expands it back.",
    target: "tab",
    inputs: [
      {
        name: "mode",
        label: "Transform Mode",
        type: "dropdown",
        options: ["Sort Keys", "Flatten (dot-notation)", "Unflatten"],
        defaultValue: "Sort Keys",
      },
    ],
    sampleTest: {
      input: '{"user":{"z":1,"a":2}}',
      inputs: { mode: "Flatten (dot-notation)" },
      output: '{\n  "user.z": 1,\n  "user.a": 2\n}',
    },
    code: `async function run(inputs, context) {
  if (!context.targetText) throw new Error("Active tab has no JSON content.");

  let output;
  if (inputs.mode === "Flatten (dot-notation)") {
    output = context.utils.jsonFlatten(context.targetText, ".");
  } else if (inputs.mode === "Unflatten") {
    output = context.utils.jsonUnflatten(context.targetText, ".");
  } else {
    output = context.utils.jsonSortKeys(context.targetText, 2);
  }

  context.createTab("transformed.json", output, { language: "json" });
}`,
  }),
  makeTemplate("tpl_v2_query_string_json", "Data Conversion", "❓", {
    name: "URL Query String ↔ JSON",
    description:
      "Parses URL query strings (?a=1&b=2) into JSON or serializes JSON objects back to query strings.",
    target: "tab",
    inputs: [
      {
        name: "mode",
        label: "Direction",
        type: "dropdown",
        options: ["Query String → JSON", "JSON → Query String"],
        defaultValue: "Query String → JSON",
      },
    ],
    sampleTest: {
      input: "?page=2&tag=js&tag=ts",
      inputs: { mode: "Query String → JSON" },
      output: '{\n  "page": "2",\n  "tag": [\n    "js",\n    "ts"\n  ]\n}',
    },
    code: `async function run(inputs, context) {
  if (!context.targetText.trim()) throw new Error("Active tab is empty.");

  if (inputs.mode === "JSON → Query String") {
    const qs = context.utils.toQueryString(context.targetText);
    context.createTab("query-string.txt", qs);
  } else {
    const json = context.utils.parseQueryString(context.targetText);
    context.createTab("query.json", json, { language: "json" });
  }
}`,
  }),

  // Encoding & Security (+3)
  makeTemplate("tpl_v2_jwt_decoder", "Encoding & Security", "🪪", {
    name: "JWT Decoder (Offline)",
    description:
      "Inspects a JWT token header and payload locally as formatted JSON (1-click, no signature check).",
    target: "tab",
    inputs: [],
    sampleTest: {
      input: "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ1c2VyXzEiLCJuYW1lIjoiQWRhIn0.sig",
      output: '{\n  "header": {\n    "alg": "HS256"\n  },\n  "payload": {\n    "sub": "user_1",\n    "name": "Ada"\n  }\n}',
    },
    code: `async function run(inputs, context) {
  if (!context.targetText.trim()) throw new Error("Paste a JWT token to decode.");
  const decoded = context.utils.decodeJwt(context.targetText);
  context.createTab("jwt-decoded.json", decoded, { language: "json" });
}`,
  }),
  makeTemplate("tpl_v2_hex_codec", "Encoding & Security", "🧱", {
    name: "Text ↔ Hex Converter",
    description:
      "Encodes UTF-8 text into space-separated hex bytes or decodes hex back into text.",
    target: "selection",
    inputs: [
      {
        name: "mode",
        label: "Action",
        type: "dropdown",
        options: ["Text → Hex", "Hex → Text"],
        defaultValue: "Text → Hex",
      },
    ],
    sampleTest: {
      input: "Hi",
      inputs: { mode: "Text → Hex" },
      output: "48 69",
    },
    code: `async function run(inputs, context) {
  const source = context.selectedText || context.currentTab?.content || "";
  if (!source) throw new Error("No text available.");
  const result = context.utils.toHex(source, inputs.mode === "Hex → Text");
  if (context.selectedText) {
    context.replaceSelection(result);
  } else {
    context.createTab("hex-output.txt", result);
  }
}`,
  }),
  makeTemplate("tpl_v2_hash_generator", "Encoding & Security", "🛡️", {
    name: "Hash Generator (SHA-256 / SHA-512)",
    description:
      "Computes a cryptographic hex hash of the active tab or selection using Web Crypto API.",
    target: "tab",
    inputs: [
      {
        name: "algorithm",
        label: "Algorithm",
        type: "dropdown",
        options: ["SHA-256", "SHA-512", "SHA-384", "SHA-1"],
        defaultValue: "SHA-256",
      },
    ],
    sampleTest: {
      input: "hello",
      inputs: { algorithm: "SHA-256" },
      output: "2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824",
    },
    code: `async function run(inputs, context) {
  if (!context.targetText) throw new Error("No text found to hash.");
  const hash = await context.utils.hashString(context.targetText, inputs.algorithm);
  context.log(inputs.algorithm + ":", hash);
  context.createTab("hash.txt", hash);
}`,
  }),

  // Text Processing (+2)
  makeTemplate("tpl_v2_remove_accents", "Text Processing", "🔤", {
    name: "Remove Vietnamese Accents",
    description:
      "Strips Vietnamese and Unicode diacritics while keeping original spaces and capitalization (1-click).",
    target: "selection",
    inputs: [],
    sampleTest: {
      input: "Đường phố Hà Nội đẹp",
      output: "Duong pho Ha Noi dep",
    },
    code: `async function run(inputs, context) {
  const source = context.selectedText || context.currentTab?.content || "";
  if (!source) throw new Error("No text found.");
  const cleaned = context.utils.removeAccents(source);
  if (context.selectedText) {
    context.replaceSelection(cleaned);
  } else {
    context.replaceCurrentTab(cleaned);
  }
}`,
  }),
  makeTemplate("tpl_v2_strip_html", "Text Processing", "🧼", {
    name: "Strip HTML Tags",
    description:
      "Removes HTML tags, <script>/<style> blocks, and common entities to extract plain text (1-click).",
    target: "tab",
    inputs: [],
    sampleTest: {
      input: "<p>Hello <b>Scripta</b> &amp; friends</p>",
      output: "Hello Scripta & friends",
    },
    code: `async function run(inputs, context) {
  if (!context.targetText) throw new Error("No HTML content found.");
  const plain = context.utils.stripHtml(context.targetText);
  context.createTab("plain-text.txt", plain);
}`,
  }),
];
