import type {
  Completion,
  CompletionContext,
  CompletionResult,
  CompletionSource,
} from "@codemirror/autocomplete";
import type { ScriptInputDef } from "../types/script.types";
import { createRuntimeContextProvider } from "../completion/runtimeContextProvider";

export interface DynamicScriptJsCompletion {
  source: CompletionSource;
  setInputs: (inputs: readonly ScriptInputDef[]) => void;
}

/**
 * Backward-compatible wrapper around `createRuntimeContextProvider` whose
 * input definitions can be updated reactively without recreating EditorView.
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
 * Builds a synchronous CodeMirror CompletionSource for Scripta's Worker runtime.
 */
export function createScriptJsCompletionSource(
  getInputs: () => readonly ScriptInputDef[],
): CompletionSource {
  const provider = createRuntimeContextProvider();
  return (context: CompletionContext): CompletionResult | null =>
    provider.complete(context, { getInputs }) as CompletionResult | null;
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
