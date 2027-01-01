import { rewriteInteractiveCalls } from "./interactiveCallRewriter";
import { PauseableTimer } from "./pauseableTimer";
import {
  createSabChannel,
  isSabSyncSupported,
  writeSabResponse,
} from "./sabBridge";
import type {
  ConsoleDialogKind,
  ConsoleDialogResult,
  ConsoleEvalResult,
  ConsoleExecutionHandle,
  ConsoleExecutionOptions,
  ConsoleExecutionResult,
  ConsoleHostPort,
  ConsoleMainToWorkerMessage,
  ConsoleTransportMode,
  ConsoleWorkerToMainMessage,
  SabChannelBuffers,
} from "./types";

const DEFAULT_CONSOLE_TIMEOUT_MS = 10_000;

async function resolveDialogRequest(
  kind: ConsoleDialogKind,
  message: string,
  defaultValue: string | undefined,
  host: ConsoleHostPort | undefined,
): Promise<ConsoleDialogResult> {
  if (kind === "prompt") {
    if (host?.prompt) {
      return await host.prompt(message, defaultValue);
    }
    host?.emit(
      "warn",
      `[prompt] Headless mode: returning null for "${message}"`,
    );
    return null;
  }

  if (kind === "confirm") {
    if (host?.confirm) {
      return await host.confirm(message);
    }
    host?.emit(
      "warn",
      `[confirm] Headless mode: returning false for "${message}"`,
    );
    return false;
  }

  if (host?.alert) {
    await host.alert(message);
    return undefined;
  }
  host?.emit("dialog", `[alert] ${message}`);
  return undefined;
}

/**
 * Executes JavaScript inside an isolated, abortable Web Worker with:
 * - Adaptive Worker <-> Main dialog transport (`sab-sync` when COOP/COEP
 *   enables SharedArrayBuffer + Atomics, otherwise `async-rpc` with safe
 *   lexer-aware rewriting of top-level & async prompt/confirm/alert calls).
 * - Pauseable timeout that freezes while awaiting user dialog input.
 * - Real-time streaming of console.* entries via `ConsoleHostPort`.
 */
export function createConsoleWorkerExecution(
  code: string,
  options: ConsoleExecutionOptions = {},
): ConsoleExecutionHandle {
  const timeoutMs = options.timeoutMs ?? DEFAULT_CONSOLE_TIMEOUT_MS;
  const host = options.host;
  const signal = options.signal;
  const useSab = options.preferSab !== false && isSabSyncSupported();
  const transport: ConsoleTransportMode = useSab ? "sab-sync" : "async-rpc";

  let isSettled = false;
  let worker: Worker | null = null;
  let timer: PauseableTimer | null = null;
  let sab: SabChannelBuffers | undefined;
  let resolvePromise!: (res: ConsoleExecutionResult) => void;
  const startTime = performance.now();

  const onExternalAbort = () => {
    abort();
  };

  const cleanup = () => {
    timer?.clear();
    timer = null;
    if (worker) {
      worker.terminate();
      worker = null;
    }
    signal?.removeEventListener("abort", onExternalAbort);
  };

  const settle = (result: ConsoleExecutionResult) => {
    if (isSettled) return;
    isSettled = true;
    cleanup();
    resolvePromise(result);
  };

  const abort = () => {
    if (isSettled) return;
    settle({
      success: false,
      output: "",
      error: "Execution stopped by user",
      aborted: true,
      transport,
      durationMs: Math.round(performance.now() - startTime),
    });
  };

  const promise = new Promise<ConsoleExecutionResult>((resolve) => {
    resolvePromise = resolve;

    if (signal?.aborted) {
      settle({
        success: false,
        output: "",
        error: "Execution stopped by user",
        aborted: true,
        transport,
        durationMs: 0,
      });
      return;
    }

    let preparedCode = code;
    if (transport === "async-rpc") {
      const rewritten = rewriteInteractiveCalls(code);
      preparedCode = rewritten.code;
      if (rewritten.hasNonAsyncDialogCall) {
        host?.emit(
          "system",
          "Tip: Calls to prompt()/confirm() inside a synchronous function require async/await (or cross-origin isolation) to pause execution.",
        );
      }
    } else {
      try {
        sab = createSabChannel();
      } catch {
        // Fallback defensively if SAB allocation fails
      }
    }

    const activeTransport: ConsoleTransportMode =
      transport === "sab-sync" && sab ? "sab-sync" : "async-rpc";

    try {
      worker = new Worker(new URL("./consoleWorker.ts", import.meta.url), {
        type: "module",
      });

      timer = new PauseableTimer(timeoutMs, () => {
        settle({
          success: false,
          output: "",
          error: `Execution timed out (${Math.round(timeoutMs / 1000)}s limit)`,
          timedOut: true,
          transport: activeTransport,
          durationMs: Math.round(performance.now() - startTime),
        });
      });

      signal?.addEventListener("abort", onExternalAbort, { once: true });

      worker.onmessage = (event: MessageEvent<ConsoleWorkerToMainMessage>) => {
        if (isSettled) return;
        const msg = event.data;
        if (!msg) return;

        if ("type" in msg) {
          if (msg.type === "console-entry") {
            host?.emit(msg.level, msg.message);
            return;
          }
          if (msg.type === "console-clear") {
            host?.clear();
            return;
          }
          if (msg.type === "dialog-request") {
            timer?.pause();
            void resolveDialogRequest(
              msg.kind,
              msg.message,
              msg.defaultValue,
              host,
            )
              .catch((): ConsoleDialogResult =>
                msg.kind === "confirm"
                  ? false
                  : msg.kind === "prompt"
                    ? null
                    : undefined,
              )
              .then((value) => {
                if (isSettled) return;
                if (msg.syncSab && sab) {
                  writeSabResponse(sab, value);
                } else {
                  const responseMsg: ConsoleMainToWorkerMessage = {
                    type: "dialog-response",
                    requestId: msg.requestId,
                    value,
                  };
                  worker?.postMessage(responseMsg);
                }
                timer?.resume();
              });
            return;
          }
        }

        if ("mode" in msg && msg.mode === "eval-console") {
          settle({
            success: msg.success,
            output: msg.output,
            error: msg.error,
            transport: activeTransport,
            durationMs: msg.durationMs,
          });
        }
      };

      worker.onerror = (err: ErrorEvent) => {
        settle({
          success: false,
          output: "",
          error: err.message,
          transport: activeTransport,
          durationMs: Math.round(performance.now() - startTime),
        });
      };

      const payload: ConsoleMainToWorkerMessage = {
        mode: "eval-console",
        code: preparedCode,
        ...(activeTransport === "sab-sync" && sab
          ? { transport: "sab-sync", sab }
          : {}),
      };
      worker.postMessage(payload);
      timer.start();
    } catch (err: unknown) {
      settle({
        success: false,
        output: "",
        error: err instanceof Error ? err.message : String(err),
        transport: activeTransport,
        durationMs: Math.round(performance.now() - startTime),
      });
    }
  });

  return { promise, abort };
}

/**
 * Backward-compatible facade for headless execution of JS inside a Web Worker.
 */
export async function executeConsoleCodeInWorker(
  code: string,
  timeoutMs = DEFAULT_CONSOLE_TIMEOUT_MS,
): Promise<ConsoleEvalResult> {
  const res = await createConsoleWorkerExecution(code, { timeoutMs }).promise;
  return {
    success: res.success,
    output: res.output,
    error: res.error,
  };
}
