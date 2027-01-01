import type {
  ScriptExecutionContextTab,
  ScriptPermissions,
  ScriptRunResult,
  ScriptTarget,
} from "../types/script.types";

export interface ScriptExecutionRequest {
  code: string;
  inputs: Record<string, unknown>;
  target: ScriptTarget;
  permissions?: ScriptPermissions;
  currentTab: ScriptExecutionContextTab | null;
  openTabs: ScriptExecutionContextTab[];
  timeoutMs?: number;
}

export interface ScriptExecutionHandle {
  promise: Promise<ScriptRunResult>;
  abort: () => void;
}

/**
 * Abstraction over script execution runtimes (DIP).
 */
export interface IScriptExecutionEngine {
  execute(request: ScriptExecutionRequest): ScriptExecutionHandle;
}
