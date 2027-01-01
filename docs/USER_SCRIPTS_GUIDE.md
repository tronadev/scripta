# ⚙️ Scripta User Scripts Guide (v2)

Scripta includes a built-in **User Script Automation Engine** that lets you transform documents, convert data formats, and automate repetitive editing tasks using modern JavaScript — executed safely inside a dedicated Web Worker with zero UI blocking.

---

## 1. Quick Start

1. Open **Scripts → Script Manager...** (or press the shortcut bound to `scripts.manager`).
2. Click **New Script** (or switch to the **Templates** tab to install one of 36 ready-made scripts).
3. In the 2-column **Script Editor**:
   - **Left pane**: Write `async function run(inputs, context) { ... }`. Use **+ Input** to insert parameter references and **Utils** to browse/insert the 40 built-in helpers.
   - **Right pane (Inspector)**:
     - **Config**: Set name, description, target (`Tab` / `Selection` / `None`), folder, network permission, and input parameters.
     - **Test Run**: Execute a dry-run right next to your code without modifying open tabs.
     - **JSON**: Inspect, copy, or apply the raw Scripta v2 JSON definition.
4. Press **`Ctrl + S`** (or **`Cmd + S`**) to save.

### Running Scripts
- **0-input scripts**: Clicking **Run** (in Script Manager or **Scripts** menu) executes immediately in **1 click** and displays a compact notification banner. If an error occurs, the log modal opens automatically.
- **Scripts with inputs**: Clicking **Run** opens the parameter dialog (remembering your last-used values for the current session).
- **Run with Log...**: Available inside the `...` overflow menu on any script card to always inspect console output.
- **Pin to Top**: Click the star icon on a script card to surface it under **Pinned** at the top of the **Scripts** menu.

---

## 2. Script Entrypoint & Lifecycle

Every script must define an `async function run(inputs, context)` entrypoint:

```js
async function run(inputs, context) {
  const source = context.targetText;
  if (!source) {
    throw new Error("No input text available.");
  }

  const transformed = context.utils.trimLines(source);
  context.log("Processed", transformed.length, "characters.");

  context.createTab("Formatted Output", transformed);
}
```

### Default Return Behavior
If your script does **not** call `createTab`, `replaceCurrentTab`, `replaceSelection`, or `appendToCurrentTab`, any non-nullish return value is automatically opened in a new `"Script Output"` tab (objects are formatted with `JSON.stringify(value, null, 2)`).

### Undo Support (`Ctrl + Z`)
When a script mutates the active editor via `context.replaceSelection(text)` or `context.replaceCurrentTab(text)`, Scripta dispatches a single CodeMirror transaction through `IEditorBridge` — so pressing **`Ctrl + Z`** immediately restores your previous text.

---

## 3. Context API Reference

| Property / Method | Signature | Description |
| :--- | :--- | :--- |
| `context.target` | `"tab" \| "selection" \| "none"` | Configured execution target of the script. |
| `context.targetText` | `string` | Active tab content (for `"tab"`), selected text (for `"selection"`), or `""` (for `"none"`). |
| `context.selectedText` | `string` | Exact active CodeMirror 6 selection (empty string if nothing is selected). |
| `context.currentTab` | `{ id, name, content?, language, selectedText? } \| null` | Metadata and content of the active tab. |
| `context.getTab(nameOrId)` | `(nameOrId: string) => TabSnapshot \| null` | Looks up an open tab by ID or filename. |
| `context.getAllTabs()` | `() => TabSnapshot[]` | Returns snapshots of open tabs. Other tabs' `content` is serialized on demand when the script uses a `tab` input or references `getTab` / `getAllTabs`. |
| `context.createTab(name, content, options?)` | `(name: string, content: string, options?: { language?: string }) => void` | Opens the result in a new tab with an optional syntax hint (e.g. `{ language: "json" }`). |
| `context.replaceCurrentTab(content)` | `(content: string) => void` | Replaces the entire active tab content in an undoable transaction. |
| `context.replaceSelection(content)` | `(content: string) => void` | Replaces the active selection in an undoable transaction (falls back to creating a new tab if selection is empty). |
| `context.appendToCurrentTab(content)` | `(content: string) => void` | Inserts content at the current cursor position. |
| `context.log(...args)` | `(...args: unknown[]) => void` | Appends formatted output lines to the execution log. |
| `context.utils` | `ScriptStdlib` | Static built-in standard library (40 utilities, see below). |
| `context.functions` | `ScriptStdlib` | Backward-compatible alias for `context.utils` (supports v1 scripts). |
| `context.fetch(url, init?)` | `typeof fetch` | HTTP fetch — **disabled by default** unless `Allow Network Access` is enabled. |

---

## 4. Built-in Standard Library (`context.utils`)

All standard helpers are statically bundled into the worker and always kept up to date — no manual library setup or IndexedDB syncing required.

### Text Utilities (14)
| Function | Signature | Description |
| :--- | :--- | :--- |
| `capitalize` | `(str: string) => string` | Capitalizes the first letter of each word. |
| `slugify` | `(str: string) => string` | Converts text (including Vietnamese accents & `đ`/`Đ`) into an ASCII-safe URL slug. |
| `sortLines` | `(text: string, descending?: boolean, ignoreCase?: boolean) => string` | Sorts lines alphabetically. |
| `removeDuplicateLines` | `(text: string) => string` | Deduplicates lines while preserving order. |
| `trimLines` | `(text: string) => string` | Trims leading/trailing whitespace from each line. |
| `filterLines` | `(text: string, pattern: string, invert?: boolean) => string` | Keeps or removes lines matching a regex pattern. |
| `insertSeparator` | `(text: string, separator?: string, mode?: "Every Character" \| "Every Word") => string` | Inserts a delimiter after each character or word. |
| `convertCase` | `(text: string, targetCase: string) => string` | Converts to `UPPERCASE`, `lowercase`, `Title Case`, `camelCase`, `PascalCase`, `snake_case`, `kebab-case`, or `CONSTANT_CASE`. |
| `countWords` | `(text: string) => { words, chars, charsNoSpaces, lines, paragraphs }` | Returns word, character, line, and paragraph statistics. |
| `stripEmptyLines` | `(text: string) => string` | Removes blank and whitespace-only lines. |
| `numberLines` | `(text: string, start?: number, separator?: string) => string` | Prefixes non-empty lines with sequential numbers. |
| `extractMatches` | `(text: string, pattern: string, deduplicate?: boolean) => string[]` | Extracts all regex matches (emails, URLs, numbers, etc.) as an array. |
| `removeAccents` | `(str: string) => string` | Strips Vietnamese and Unicode diacritics while keeping spaces and casing. |
| `stripHtml` | `(html: string) => string` | Removes HTML tags, script/style blocks, and common entities into plain text. |

### Data & Color Utilities (12)
| Function | Signature | Description |
| :--- | :--- | :--- |
| `jsonPrettify` | `(jsonStr: string, indent?: number) => string` | Pretty-prints JSON with custom indentation. |
| `jsonMinify` | `(jsonStr: string) => string` | Minifies JSON to a single line. |
| `csvToJson` | `(csvText: string, delimiter?: string) => string` | Converts delimited CSV rows to a JSON array. |
| `jsonToCsv` | `(jsonStr: string, delimiter?: string) => string` | Converts a JSON array of objects to escaped CSV. |
| `csvToMarkdownTable` | `(csvText: string, delimiter?: string) => string` | Converts CSV rows directly into a GitHub Markdown table. |
| `jsonSortKeys` | `(jsonStr: string, indent?: number) => string` | Recursively sorts all object keys alphabetically for clean diffs. |
| `jsonFlatten` | `(jsonStr: string, delimiter?: string) => string` | Flattens nested JSON objects into dot-notation key/value pairs. |
| `jsonUnflatten` | `(jsonStr: string, delimiter?: string) => string` | Expands dot-notation JSON keys back into nested objects. |
| `parseQueryString` | `(query: string) => string` | Parses a URL query string into formatted JSON. |
| `toQueryString` | `(jsonStr: string) => string` | Serializes a JSON object into a URL query string. |
| `colorConvert` | `(colorStr: string, targetFormat?: "RGB" \| "RGBA" \| "HSL") => string` | Converts HEX colors (`#rgb` / `#rrggbb`) to RGB, RGBA, or HSL. |
| `parseTimestamp` | `(input: string \| number) => { iso, local, unixSeconds, unixMs }` | Converts a Unix timestamp (seconds/ms) or date string into ISO, local, and Unix formats. |

### Math & Conversion Utilities (6)
| Function | Signature | Description |
| :--- | :--- | :--- |
| `convertBase` | `(value: string \| number, fromBase?: number, toBase?: number) => string` | Converts numbers between bases 2–36 (`BIN`, `OCT`, `DEC`, `HEX`) using `BigInt` precision. |
| `numberStats` | `(text: string) => { count, sum, avg, min, max, median }` | Extracts numbers from text/columns and computes summary statistics. |
| `formatNumber` | `(value: number \| string, decimals?: number, locale?: string) => string` | Formats numbers with thousands separators and optional fixed decimal places. |
| `formatBytes` | `(bytes: number \| string, decimals?: number) => string` | Converts raw byte counts into human-readable units (`B`, `KB`, `MB`, `GB`, `TB`). |
| `convertUnit` | `(value: number \| string, fromUnit: string, toUnit: string) => number` | Converts common length (`mm`..`mi`), mass (`mg`..`lb`), and temperature (`c`/`f`/`k`) units. |
| `romanConvert` | `(value: number \| string) => string \| number` | Converts between integers (`1`–`3999`) and Roman numerals both ways. |

### Encoding & Obfuscation Utilities (8)
| Function | Signature | Description |
| :--- | :--- | :--- |
| `base64Encode` | `(str: string) => string` | Encodes UTF-8 text into Base64. |
| `base64Decode` | `(base64Str: string) => string` | Decodes Base64 back into UTF-8 text. |
| `urlEncodeDecode` | `(str: string, isDecode?: boolean) => string` | Encodes or decodes a URI component string. |
| `htmlEntities` | `(text: string, isDecode?: boolean) => string` | Escapes or unescapes HTML entities (`&`, `<`, `>`, `"`, `'`). |
| `xorCipher` | `(text: string, password: string, isDecrypt?: boolean) => string` | Lightweight password-based XOR obfuscation in Base64 (not for sensitive secrets). |
| `decodeJwt` | `(token: string) => string` | Decodes a JWT header and payload into pretty JSON (offline, no signature check). |
| `toHex` | `(str: string, isDecode?: boolean) => string` | Converts UTF-8 text to space-separated hex bytes or decodes hex back to text. |
| `hashString` | `(str: string, algorithm?: "SHA-256" \| "SHA-1" \| "SHA-384" \| "SHA-512") => Promise<string>` | Computes a cryptographic hex digest asynchronously via Web Crypto API (`await`). |

---

## 5. Input Parameter Types

Define parameters in **Config → Inputs**; values are passed directly as `inputs.<name>`:

| Type | UI Control | Runtime JS Type |
| :--- | :--- | :--- |
| `string` | Single-line text input | `string` |
| `text` | Resizable monospace textarea | `string` |
| `int` | `NumberStepper` (`−` / `+` hold-to-repeat) | `number` |
| `boolean` | `ToggleSwitch` | `boolean` |
| `dropdown` | `SettingSelect` popover | `string` |
| `tab` | `SettingSelect` of open tabs | `string` (tab ID) |
| `datetime` | Native `datetime-local` input | `string` |

Variable names must be valid JavaScript identifiers (`^[A-Za-z_$][A-Za-z0-9_$]*$`) and unique per script.

---

## 6. Security & Sandbox Model

- **Worker Isolation**: Every script runs in a dedicated, short-lived module Web Worker that terminates immediately upon completion, timeout (**30s default**), or manual **Stop / Abort**.
- **Global Shadowing**: Same-origin storage and messaging globals (`indexedDB`, `caches`, `BroadcastChannel`, `importScripts`, `WebSocket`, `EventSource`, `XMLHttpRequest`, `fetch`, `self`, `globalThis`) are shadowed to `undefined` inside the user script evaluation scope.
- **Opt-In Network Permission**: `permissions.network` defaults to `false`. Calling `context.fetch()` while disabled throws an explicit permission error. Scripts requesting network access show a `Network` badge and trigger a confirmation warning during JSON import.
- **Zero Main-Thread Eval**: Verified automatically by `scripts/check-bundle-budget.mjs`.

---

## 7. Export / Import Schema v2 & Migration from v1

### Bundle Schema v2 (`scripta_scripts_YYYY-MM-DD.json`)

```json
{
  "format": "scripta-scripts",
  "schemaVersion": 2,
  "exportedAt": 1735362000000,
  "folders": [
    {
      "id": "folder_text",
      "name": "Text Utilities",
      "order": 0,
      "createdAt": 1735362000000,
      "updatedAt": 1735362000000
    }
  ],
  "scripts": [
    {
      "schemaVersion": 2,
      "id": "script_trim_sort",
      "name": "Trim & Sort",
      "description": "Cleans and sorts active tab lines",
      "folderId": "folder_text",
      "order": 0,
      "target": "tab",
      "permissions": { "network": false },
      "inputs": [],
      "code": "async function run(inputs, context) { context.replaceCurrentTab(context.utils.sortLines(context.utils.trimLines(context.targetText))); }",
      "pinned": false,
      "createdAt": 1735362000000,
      "updatedAt": 1735362000000
    }
  ]
}
```

### Automatic Migration from v1
- On startup (introduced in IndexedDB **`TextEditorDB` v8**; current schema is **`v9`**), Scripta creates the `script_folders` store and migrates any v1 scripts idempotently:
  - `group` strings are normalized into `ScriptFolder` entities.
  - Sequential `order` values are assigned so drag-and-drop ordering persists across reloads.
  - Legacy **custom** functions referenced by a script are safely inlined into that script's source code.
  - Legacy **built-in** functions continue to resolve seamlessly via the `context.functions` alias.
- Importing a v1 JSON bundle or single v1 script file automatically migrates it on import.

---

## 8. Cookbook Examples

### A. Filter Log Errors into a New Tab
```js
async function run(inputs, context) {
  const pattern = inputs.pattern || "ERROR|WARN";
  const matches = context.utils.filterLines(context.targetText, pattern, false);
  const count = matches ? matches.split(/\r?\n/).length : 0;
  context.log(`Found ${count} matching lines.`);
  context.createTab("filtered.log", matches);
}
```

### B. Convert Selected Text to `kebab-case` (Undoable)
```js
async function run(inputs, context) {
  if (!context.selectedText) {
    throw new Error("Please select some text first.");
  }
  const converted = context.utils.convertCase(context.selectedText, "kebab-case");
  context.replaceSelection(converted);
}
```

### C. Fetch JSON from a Public API (Requires *Allow Network Access*)
```js
async function run(inputs, context) {
  const response = await context.fetch(inputs.url);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  const data = await response.json();
  context.createTab("response.json", JSON.stringify(data, null, 2), {
    language: "json",
  });
}
```
