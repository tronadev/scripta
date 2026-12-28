import type {
  ConsoleEvalWorkerPayload,
  ConsoleEvalWorkerResponse,
} from "./consoleWorker";

export interface ConsoleEvalResult {
  success: boolean;
  output: string;
  error: string | null;
}

const DEFAULT_CONSOLE_TIMEOUT_MS = 10_000;

/**
 * Executes arbitrary JavaScript inside a dedicated, short-lived Web Worker.
 * Sensitive same-origin globals are shadowed inside the evaluation scope, and
 * execution is forcibly terminated on timeout to keep the UI responsive.
 */
export function executeConsoleCodeInWorker(
  code: string,
  timeoutMs = DEFAULT_CONSOLE_TIMEOUT_MS,
): Promise<ConsoleEvalResult> {
  return new Promise((resolve) => {
    let isSettled = false;
    let worker: Worker | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const cleanup = () => {
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      if (worker) {
        worker.terminate();
        worker = null;
      }
    };

    try {
      worker = new Worker(new URL("./consoleWorker.ts", import.meta.url), {
        type: "module",
      });

      timer = setTimeout(() => {
        if (!isSettled) {
          isSettled = true;
          cleanup();
          resolve({
            success: false,
            output: "",
            error: `Execution timed out (${Math.round(timeoutMs / 1000)}s limit)`,
          });
        }
      }, timeoutMs);

      worker.onmessage = (event: MessageEvent<ConsoleEvalWorkerResponse>) => {
        if (!isSettled) {
          isSettled = true;
          cleanup();
          resolve({
            success: event.data.success,
            output: event.data.output,
            error: event.data.error,
          });
        }
      };

      worker.onerror = (err: ErrorEvent) => {
        if (!isSettled) {
          isSettled = true;
          cleanup();
          resolve({
            success: false,
            output: "",
            error: err.message,
          });
        }
      };

      const payload: ConsoleEvalWorkerPayload = {
        mode: "eval-console",
        code,
      };
      worker.postMessage(payload);
    } catch (err: unknown) {
      if (!isSettled) {
        isSettled = true;
        cleanup();
        resolve({
          success: false,
          output: "",
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }
  });
}
