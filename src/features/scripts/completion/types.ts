import type {
  CompletionContext,
  CompletionResult,
} from "@codemirror/autocomplete";
import type { ScriptInputDef, ScriptTarget } from "../types/script.types";

export type ScriptEngineTier = "lite" | "ts-loading" | "ts-ready";

export interface ScriptCompletionEnv {
  getInputs: () => readonly ScriptInputDef[];
  getTarget?: () => ScriptTarget;
  getAllowNetwork?: () => boolean;
}

/**
 * Contract for pluggable script autocompletion strategies (OCP + DIP).
 * Providers are sorted by descending `priority` inside `CompletionOrchestrator`.
 */
export interface ScriptCompletionProvider {
  readonly id: string;
  readonly priority: number;
  isAvailable(): boolean;
  complete(
    context: CompletionContext,
    env: ScriptCompletionEnv,
  ): Promise<CompletionResult | null> | CompletionResult | null;
  dispose?(): void;
}

export interface ApiMemberSpec {
  label: string;
  type: "function" | "method" | "property" | "constant" | "namespace";
  detail?: string;
  info?: string;
  snippet?: string;
  returns?: InferredTypeName;
}

export type InferredTypeName =
  | "string"
  | "array"
  | "number"
  | "boolean"
  | "date"
  | "regexp"
  | "map"
  | "set"
  | "promise"
  | "url"
  | "urlSearchParams"
  | "error"
  | "object"
  | "tabObject"
  | "crypto"
  | "subtleCrypto";

export interface InferredSymbol {
  kind: InferredTypeName;
  /** Extracted keys when declared from an object literal (`{ a: 1, b: 2 }`). */
  objectKeys?: string[];
}
