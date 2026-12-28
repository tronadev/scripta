import type {
  LegacyScriptEmbeddedFunction,
  LegacyScriptFunction,
  LegacyScriptFunctionParamDef,
  LegacyScriptMetadata,
  LegacyScriptsExportBundle,
} from "./legacy.types";

export type ScriptInputType =
  | "tab"
  | "dropdown"
  | "int"
  | "string"
  | "text"
  | "boolean"
  | "datetime";

export interface ScriptInputDef {
  name: string;
  label: string;
  type: ScriptInputType;
  required?: boolean;
  defaultValue?: string | number | boolean;
  options?: string[];
  description?: string;
}

export type ScriptTarget = "tab" | "selection" | "none";

export interface ScriptPermissions {
  network?: boolean;
}

export interface ScriptFolder {
  id: string;
  name: string;
  order: number;
  createdAt: number;
  updatedAt: number;
}

export interface UserScript {
  schemaVersion: 2;
  id: string;
  name: string;
  description: string;
  folderId: string | null;
  order: number;
  target: ScriptTarget;
  permissions?: ScriptPermissions;
  inputs: ScriptInputDef[];
  code: string;
  sampleInput?: string;
  author?: string;
  version?: string;
  pinned?: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface ScriptExportBundleV2 {
  format: "scripta-scripts";
  schemaVersion: 2;
  exportedAt: number;
  folders: ScriptFolder[];
  scripts: UserScript[];
}

export type ScriptMutationMode =
  | "new-tab"
  | "replace-tab"
  | "replace-selection"
  | "append-tab"
  | "none";

export interface ScriptRunResult {
  success: boolean;
  logs: string[];
  outputTabName?: string;
  outputContent?: string;
  outputLanguage?: string;
  mutationMode?: ScriptMutationMode;
  replaceCurrentTab?: boolean;
  aborted?: boolean;
  error?: string;
  durationMs: number;
}

export interface ScriptExecutionContextTab {
  id: string;
  name: string;
  content?: string;
  language: string;
  selectedText?: string;
}

// Temporary legacy aliases removed in Phase 4 when old UI components are deleted.
export type ScriptFunctionParamDef = LegacyScriptFunctionParamDef;
export type ScriptFunction = LegacyScriptFunction;
export type ScriptEmbeddedFunction = LegacyScriptEmbeddedFunction;
export type ScriptMetadata = LegacyScriptMetadata;
export type ScriptsExportBundle = LegacyScriptsExportBundle;

export interface ScriptWorkerRunPayload {
  mode?: "run-script";
  code: string;
  usedFunctions?: { name: string; params: string[]; code: string }[];
  inputsBuffer: ArrayBuffer;
  contextBuffer: ArrayBuffer;
  permissions?: ScriptPermissions;
  sampleInputSnippet?: string;
  defaultInputs?: Record<string, unknown>;
}

export interface FunctionTestWorkerPayload {
  mode: "test-function";
  name: string;
  code: string;
  paramNames: string[];
  sampleInput: string;
}

export interface ConsoleEvalWorkerPayload {
  mode: "eval-console";
  code: string;
}

export type ScriptWorkerPayload =
  | ScriptWorkerRunPayload
  | FunctionTestWorkerPayload
  | ConsoleEvalWorkerPayload;

export interface ScriptWorkerResponse {
  success: boolean;
  logs: string[];
  outputTabName?: string;
  outputContent?: string;
  outputLanguage?: string;
  mutationMode?: ScriptMutationMode;
  replaceCurrentTab?: boolean;
  error?: string;
  durationMs: number;
}

export interface FunctionTestWorkerResponse {
  mode: "test-function";
  success: boolean;
  output: string;
  error: string | null;
  durationMs: number;
}

export interface ConsoleEvalWorkerResponse {
  mode: "eval-console";
  success: boolean;
  output: string;
  error: string | null;
  durationMs: number;
}
