import type { SupportedLanguage } from "../../../core/types/file.types";
import type {
  ConsoleExecutionHandle,
  ConsoleHostPort,
} from "../../../core/sandbox";

export interface ConsoleRuntimeExecuteOptions {
  timeoutMs?: number;
  signal?: AbortSignal;
}

/**
 * Pluggable contract for executable console languages (OCP / LSP / DIP).
 */
export interface IConsoleRuntime {
  readonly id: string;
  readonly languages: readonly SupportedLanguage[];
  execute(
    code: string,
    language: SupportedLanguage,
    host: ConsoleHostPort,
    options?: ConsoleRuntimeExecuteOptions,
  ): ConsoleExecutionHandle;
}
