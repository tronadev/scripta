import type {
  ScriptRunResult,
  ScriptWorkerResponse,
  ScriptWorkerRunPayload,
} from "../types/script.types";
import type {
  IScriptExecutionEngine,
  ScriptExecutionHandle,
  ScriptExecutionRequest,
} from "./types";

const DEFAULT_TIMEOUT_MS = 30_000;

/**
 * Web Worker implementation of `IScriptExecutionEngine` with:
 * - Zero-copy transferable ArrayBuffers for inputs and context snapshots
 * - Hard timeout termination to prevent infinite-loop UI freezes
 * - Active abort() support
 */
export class WorkerScriptEngine implements IScriptExecutionEngine {
  execute(request: ScriptExecutionRequest): ScriptExecutionHandle {
    const timeoutMs = request.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    let isSettled = false;
    let worker: Worker | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let resolvePromise: ((result: ScriptRunResult) => void) | null = null;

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

    const settle = (result: ScriptRunResult) => {
      if (isSettled) return;
      isSettled = true;
      cleanup();
      resolvePromise?.(result);
    };

    const promise = new Promise<ScriptRunResult>((resolve) => {
      resolvePromise = resolve;

      try {
        const encoder = new TextEncoder();
        const inputsBuffer = encoder.encode(
          JSON.stringify(request.inputs),
        ).buffer;
        const contextBuffer = encoder.encode(
          JSON.stringify({
            target: request.target,
            currentTab: request.currentTab,
            openTabs: request.openTabs,
          }),
        ).buffer;

        worker = new Worker(new URL("./scriptWorker.ts", import.meta.url), {
          type: "module",
        });

        timer = setTimeout(() => {
          settle({
            success: false,
            logs: [
              `[Timeout] Script execution exceeded ${Math.round(timeoutMs / 1000)}-second time limit.`,
            ],
            error: `Execution timed out (${Math.round(timeoutMs / 1000)}s limit)`,
            durationMs: timeoutMs,
          });
        }, timeoutMs);

        worker.onmessage = (event: MessageEvent<ScriptWorkerResponse>) => {
          settle(event.data);
        };

        worker.onerror = (err: ErrorEvent) => {
          settle({
            success: false,
            logs: [`[Worker Error] ${err.message}`],
            error: err.message,
            durationMs: 0,
          });
        };

        const payload: ScriptWorkerRunPayload = {
          mode: "run-script",
          code: request.code,
          inputsBuffer,
          contextBuffer,
          permissions: { network: Boolean(request.permissions?.network) },
        };

        worker.postMessage(payload, [inputsBuffer, contextBuffer]);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        settle({
          success: false,
          logs: [`[Runner Error] Failed to initialize worker: ${msg}`],
          error: msg,
          durationMs: 0,
        });
      }
    });

    const abort = () => {
      settle({
        success: false,
        aborted: true,
        logs: ["[Aborted] Script execution was cancelled by user."],
        error: "Execution cancelled",
        durationMs: 0,
      });
    };

    return { promise, abort };
  }
}

export const defaultScriptEngine: IScriptExecutionEngine =
  new WorkerScriptEngine();
