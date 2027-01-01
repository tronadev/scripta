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

export interface ScriptSampleTest {
  /** Sample targetText (tab content or selected text) */
  input: string;
  /** Optional sample inputs object (e.g. { mode: "Decode from Base64" }) */
  inputs?: Record<string, unknown>;
  /** Sample expected output preview */
  output: string;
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
  sampleTest?: ScriptSampleTest;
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

export interface ScriptWorkerRunPayload {
  mode?: "run-script";
  code: string;
  inputsBuffer: ArrayBuffer;
  contextBuffer: ArrayBuffer;
  permissions?: ScriptPermissions;
}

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
