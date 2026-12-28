import {
  snippetCompletion,
  type Completion,
  type CompletionContext,
  type CompletionResult,
  type CompletionSource,
} from "@codemirror/autocomplete";
import { STDLIB_ENTRIES } from "../stdlib/metadata";
import type { ScriptInputDef } from "../types/script.types";

const IDENTIFIER_REGEX = /^[A-Za-z_$][A-Za-z0-9_$]*$/;
const IDENTIFIER_VALID_FOR = /^[A-Za-z0-9_$]*$/;

function buildInfoElement(
  description: string,
  example?: string,
  meta?: string,
): HTMLElement {
  const container = document.createElement("div");

  const descEl = document.createElement("p");
  descEl.className = "cm-completionInfo-desc";
  descEl.textContent = description;
  container.appendChild(descEl);

  if (meta) {
    const metaEl = document.createElement("p");
    metaEl.className = "cm-completionInfo-meta";
    metaEl.textContent = meta;
    container.appendChild(metaEl);
  }

  if (example) {
    const exampleEl = document.createElement("code");
    exampleEl.className = "cm-completionInfo-example";
    exampleEl.textContent = example;
    container.appendChild(exampleEl);
  }

  return container;
}

const STDLIB_COMPLETIONS: readonly Completion[] = STDLIB_ENTRIES.map((entry) =>
  snippetCompletion(`${entry.name}(#{})`, {
    label: entry.name,
    type: "function",
    detail: entry.signature,
    info: () => buildInfoElement(entry.description, entry.example),
    boost: 2,
  }),
);

const CURRENT_TAB_COMPLETIONS: readonly Completion[] = [
  {
    label: "id",
    type: "property",
    detail: "string",
    info: () => buildInfoElement("Unique identifier of the active tab."),
  },
  {
    label: "name",
    type: "property",
    detail: "string",
    info: () => buildInfoElement("File name or title of the active tab."),
  },
  {
    label: "content",
    type: "property",
    detail: "string | undefined",
    info: () => buildInfoElement("Full text content of the active tab."),
  },
  {
    label: "language",
    type: "property",
    detail: "string",
    info: () => buildInfoElement("Syntax language ID of the active tab."),
  },
  {
    label: "selectedText",
    type: "property",
    detail: "string | undefined",
    info: () =>
      buildInfoElement("Currently selected text in the active tab, if any."),
  },
];

const CONTEXT_COMPLETIONS: readonly Completion[] = [
  {
    label: "target",
    type: "property",
    detail: '"tab" | "selection" | "none"',
    info: () => buildInfoElement("Configured execution target of this script."),
    boost: 3,
  },
  {
    label: "targetText",
    type: "property",
    detail: "string",
    info: () =>
      buildInfoElement(
        "Active tab content (target='tab'), selection (target='selection'), or empty string (target='none').",
      ),
    boost: 5,
  },
  {
    label: "selectedText",
    type: "property",
    detail: "string",
    info: () => buildInfoElement("Currently selected text in the editor."),
    boost: 3,
  },
  {
    label: "currentTab",
    type: "property",
    detail: "Tab | null",
    info: () =>
      buildInfoElement(
        "Metadata and content of the active tab, or null if none is open.",
      ),
    boost: 3,
  },
  {
    label: "utils",
    type: "namespace",
    detail: `${STDLIB_ENTRIES.length} helpers`,
    info: () =>
      buildInfoElement(
        "Built-in zero-config helper library (text, data, math, encoding).",
        "context.utils.slugify(text)",
      ),
    boost: 5,
  },
  {
    label: "functions",
    type: "namespace",
    detail: "alias of utils",
    info: () =>
      buildInfoElement(
        "Backward-compatibility alias for context.utils (v1 scripts).",
      ),
    boost: 1,
  },
  snippetCompletion("getTab(#{nameOrId})", {
    label: "getTab",
    type: "method",
    detail: "(nameOrId: string) => Tab | null",
    info: () =>
      buildInfoElement(
        "Finds an open tab by exact name or ID.",
        'const tab = context.getTab("notes.md");',
      ),
    boost: 3,
  }),
  snippetCompletion("getAllTabs()", {
    label: "getAllTabs",
    type: "method",
    detail: "() => Tab[]",
    info: () => buildInfoElement("Returns an array of all currently open tabs."),
    boost: 2,
  }),
  snippetCompletion('createTab(#{"Output"}, #{content})', {
    label: "createTab",
    type: "method",
    detail: "(name, content, options?) => void",
    info: () =>
      buildInfoElement(
        "Creates a new tab with the output content.",
        'context.createTab("Result.json", output, { language: "json" });',
      ),
    boost: 4,
  }),
  snippetCompletion("replaceCurrentTab(#{content})", {
    label: "replaceCurrentTab",
    type: "method",
    detail: "(content?: string) => void",
    info: () =>
      buildInfoElement(
        "Replaces the entire active tab content (undoable with Ctrl+Z).",
        "context.replaceCurrentTab(result);",
      ),
    boost: 4,
  }),
  snippetCompletion("replaceSelection(#{content})", {
    label: "replaceSelection",
    type: "method",
    detail: "(content: string) => void",
    info: () =>
      buildInfoElement(
        "Replaces only the active selection (undoable with Ctrl+Z).",
        "context.replaceSelection(result);",
      ),
    boost: 4,
  }),
  snippetCompletion("appendToCurrentTab(#{content})", {
    label: "appendToCurrentTab",
    type: "method",
    detail: "(content: string) => void",
    info: () =>
      buildInfoElement(
        "Appends content to the end of the active tab.",
        'context.appendToCurrentTab("\\n" + summary);',
      ),
    boost: 3,
  }),
  snippetCompletion("log(#{})", {
    label: "log",
    type: "method",
    detail: "(...args: unknown[]) => void",
    info: () =>
      buildInfoElement(
        "Writes structured output to the Test Run console log.",
        'context.log("Processed lines:", lines.length);',
      ),
    boost: 4,
  }),
  snippetCompletion("fetch(#{url})", {
    label: "fetch",
    type: "method",
    detail: "typeof fetch (opt-in permission)",
    info: () =>
      buildInfoElement(
        "Guarded Fetch API. Requires 'Allow Network Access' enabled in Config.",
        'const res = await context.fetch("https://api.example.com/data");',
      ),
    boost: 2,
  }),
];

const TOP_LEVEL_COMPLETIONS: readonly Completion[] = [
  {
    label: "context",
    type: "variable",
    detail: "ScriptContext",
    info: () =>
      buildInfoElement(
        "Execution context with targetText, tab helpers, utils stdlib, log, and guarded fetch.",
      ),
    boost: 5,
  },
  {
    label: "inputs",
    type: "variable",
    detail: "Record<string, unknown>",
    info: () =>
      buildInfoElement(
        "Runtime parameter values declared in the Inputs tab.",
      ),
    boost: 5,
  },
  snippetCompletion(
    "async function run(inputs, context) {\n  #{}\n}",
    {
      label: "run",
      type: "function",
      detail: "async function run(inputs, context)",
      info: () => buildInfoElement("Entry point required by Scripta runner."),
      boost: 3,
    },
  ),
];

function buildInputCompletions(inputs: readonly ScriptInputDef[]): Completion[] {
  return inputs
    .filter((inp) => {
      const name = inp.name?.trim() ?? "";
      return Boolean(name) && IDENTIFIER_REGEX.test(name);
    })
    .map((inp) => {
      const name = inp.name.trim();
      const metaParts: string[] = [];
      if (inp.label && inp.label !== name) metaParts.push(`Label: ${inp.label}`);
      if (inp.defaultValue !== undefined && inp.defaultValue !== "") {
        metaParts.push(`Default: ${String(inp.defaultValue)}`);
      }
      if (inp.type === "dropdown" && inp.options?.length) {
        metaParts.push(`Options: ${inp.options.join(" | ")}`);
      }
      const description =
        inp.description?.trim() || `Script input "${inp.label || name}" (${inp.type}).`;
      const meta = metaParts.length > 0 ? metaParts.join(" · ") : undefined;

      return {
        label: name,
        type: "property",
        detail: inp.type,
        info: () => buildInfoElement(description, undefined, meta),
        boost: 5,
      };
    });
}

export interface DynamicScriptJsCompletion {
  source: CompletionSource;
  setInputs: (inputs: readonly ScriptInputDef[]) => void;
}

/**
 * Encapsulates a live scriptCompletionSource whose input definitions can be
 * updated inside an effect without recreating the CodeMirror EditorView.
 */
export function createDynamicScriptJsCompletion(
  initialInputs: readonly ScriptInputDef[] = [],
): DynamicScriptJsCompletion {
  let currentInputs: readonly ScriptInputDef[] = initialInputs;
  return {
    source: createScriptJsCompletionSource(() => currentInputs),
    setInputs: (nextInputs: readonly ScriptInputDef[]) => {
      currentInputs = nextInputs;
    },
  };
}

/**
 * Builds a CodeMirror CompletionSource tailored for Scripta's Worker runtime.
 * Reads live script input definitions via `getInputs` without recreating EditorView.
 */
export function createScriptJsCompletionSource(
  getInputs: () => readonly ScriptInputDef[],
): CompletionSource {
  return (context: CompletionContext): CompletionResult | null => {
    // 1. context.utils.* or context.functions.*
    const stdlibMatch = context.matchBefore(
      /\bcontext\.(?:utils|functions)\.[A-Za-z0-9_$]*$/,
    );
    if (stdlibMatch) {
      const from = stdlibMatch.to - (stdlibMatch.text.split(".").pop()?.length ?? 0);
      return {
        from,
        options: [...STDLIB_COMPLETIONS],
        validFor: IDENTIFIER_VALID_FOR,
      };
    }

    // 2. context.currentTab.* or context.currentTab?.*
    const currentTabMatch = context.matchBefore(
      /\bcontext\.currentTab\??\.[A-Za-z0-9_$]*$/,
    );
    if (currentTabMatch) {
      const from =
        currentTabMatch.to - (currentTabMatch.text.split(".").pop()?.length ?? 0);
      return {
        from,
        options: [...CURRENT_TAB_COMPLETIONS],
        validFor: IDENTIFIER_VALID_FOR,
      };
    }

    // 3. context.*
    const ctxMatch = context.matchBefore(/\bcontext\.[A-Za-z0-9_$]*$/);
    if (ctxMatch) {
      const from = ctxMatch.to - (ctxMatch.text.split(".").pop()?.length ?? 0);
      return {
        from,
        options: [...CONTEXT_COMPLETIONS],
        validFor: IDENTIFIER_VALID_FOR,
      };
    }

    // 4. inputs.*
    const inputsMatch = context.matchBefore(/\binputs\.[A-Za-z0-9_$]*$/);
    if (inputsMatch) {
      const from =
        inputsMatch.to - (inputsMatch.text.split(".").pop()?.length ?? 0);
      const options = buildInputCompletions(getInputs());
      if (options.length === 0) return null;
      return {
        from,
        options,
        validFor: IDENTIFIER_VALID_FOR,
      };
    }

    // 5. Top-level globals (skip when immediately preceded by '.')
    const word = context.matchBefore(/[A-Za-z_$][A-Za-z0-9_$]*$/);
    if (!word) {
      if (!context.explicit) return null;
      return {
        from: context.pos,
        options: [...TOP_LEVEL_COMPLETIONS],
        validFor: IDENTIFIER_VALID_FOR,
      };
    }

    const prevChar =
      word.from > 0 ? context.state.sliceDoc(word.from - 1, word.from) : "";
    if (prevChar === ".") return null;

    return {
      from: word.from,
      options: [...TOP_LEVEL_COMPLETIONS],
      validFor: IDENTIFIER_VALID_FOR,
    };
  };
}

const JSON_TARGET_VALUES: readonly Completion[] = [
  { label: "tab", type: "enum", detail: "Active tab content" },
  { label: "selection", type: "enum", detail: "Active editor selection" },
  { label: "none", type: "enum", detail: "No target text required" },
];

const JSON_INPUT_TYPE_VALUES: readonly Completion[] = [
  { label: "string", type: "enum", detail: "Single-line text" },
  { label: "text", type: "enum", detail: "Multi-line text" },
  { label: "int", type: "enum", detail: "Integer number" },
  { label: "boolean", type: "enum", detail: "True / false toggle" },
  { label: "dropdown", type: "enum", detail: "Select from options[]" },
  { label: "tab", type: "enum", detail: "Open tab picker" },
  { label: "datetime", type: "enum", detail: "Date / time picker" },
];

const JSON_SCHEMA_KEYS: readonly Completion[] = [
  { label: "name", type: "property", detail: "string (required)" },
  { label: "description", type: "property", detail: "string" },
  { label: "target", type: "property", detail: '"tab" | "selection" | "none"' },
  { label: "version", type: "property", detail: "semver string" },
  { label: "author", type: "property", detail: "string" },
  { label: "permissions", type: "property", detail: "{ network?: boolean }" },
  { label: "network", type: "property", detail: "boolean" },
  { label: "inputs", type: "property", detail: "ScriptInputDef[]" },
  { label: "label", type: "property", detail: "input display label" },
  { label: "type", type: "property", detail: "ScriptInputType" },
  { label: "required", type: "property", detail: "boolean" },
  { label: "defaultValue", type: "property", detail: "string | number | boolean" },
  { label: "options", type: "property", detail: "string[] (dropdown)" },
  { label: "code", type: "property", detail: "async function run(inputs, context)" },
  { label: "sampleInput", type: "property", detail: "JSON string (legacy)" },
  { label: "sampleTest", type: "property", detail: "{ input, inputs?, output }" },
  { label: "input", type: "property", detail: "sampleTest input string" },
  { label: "output", type: "property", detail: "sampleTest output string" },
];

/**
 * Lightweight schema-aware CompletionSource for ScriptEditorView JSON mode.
 */
export function createScriptJsonCompletionSource(): CompletionSource {
  return (context: CompletionContext): CompletionResult | null => {
    const targetValMatch = context.matchBefore(/"target"\s*:\s*"[A-Za-z-]*$/);
    if (targetValMatch) {
      const quoteIdx = targetValMatch.text.lastIndexOf('"');
      return {
        from: targetValMatch.from + quoteIdx + 1,
        options: [...JSON_TARGET_VALUES],
        validFor: /^[A-Za-z-]*$/,
      };
    }

    const typeValMatch = context.matchBefore(/"type"\s*:\s*"[A-Za-z-]*$/);
    if (typeValMatch) {
      const quoteIdx = typeValMatch.text.lastIndexOf('"');
      return {
        from: typeValMatch.from + quoteIdx + 1,
        options: [...JSON_INPUT_TYPE_VALUES],
        validFor: /^[A-Za-z-]*$/,
      };
    }

    const keyMatch = context.matchBefore(/"[A-Za-z0-9_]*$/);
    if (keyMatch) {
      return {
        from: keyMatch.from + 1,
        options: [...JSON_SCHEMA_KEYS],
        validFor: /^[A-Za-z0-9_]*$/,
      };
    }

    if (context.explicit) {
      return {
        from: context.pos,
        options: [...JSON_SCHEMA_KEYS],
        validFor: /^[A-Za-z0-9_]*$/,
      };
    }

    return null;
  };
}
