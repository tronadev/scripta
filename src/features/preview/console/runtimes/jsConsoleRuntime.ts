import {
  createConsoleWorkerExecution,
  stripTypeScriptAnnotations,
} from "../../../../core/sandbox";
import type { IConsoleRuntime } from "../types";

/**
 * Web Worker runtime for JavaScript and TypeScript console execution.
 */
export const jsConsoleRuntime: IConsoleRuntime = {
  id: "js-worker",
  languages: ["javascript", "typescript"],
  execute(code, language, host, options) {
    const runnableCode =
      language === "typescript" ? stripTypeScriptAnnotations(code) : code;

    return createConsoleWorkerExecution(runnableCode, {
      host,
      timeoutMs: options?.timeoutMs,
      signal: options?.signal,
    });
  },
};
