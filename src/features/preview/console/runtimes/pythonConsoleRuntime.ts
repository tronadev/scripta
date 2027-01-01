import type {
  ConsoleExecutionHandle,
  ConsoleExecutionResult,
} from "../../../../core/sandbox";
import { getPyodide } from "../../services/pyodideService";
import type { IConsoleRuntime } from "../types";
import { rewritePythonInputCalls } from "./pythonInputRewriter";

const PYTHON_INPUT_PRELUDE = `
async def __scripta_input__(prompt=""):
    if prompt is None:
        prompt = ""
    val = await __scripta_js_prompt__(str(prompt))
    if val is None:
        raise EOFError("Input cancelled")
    return str(val)
`;

/**
 * Pyodide WebAssembly runtime for Python console execution.
 * - Streams stdout/stderr live into `ConsoleHostPort`.
 * - Bridges top-level & `async def` `input(prompt)` calls into Scripta's
 *   `GlobalDialogHost` via `host.prompt(prompt)` with the exact message.
 * - Keeps synchronous `window.prompt` fallback on `pyodide.setStdin` for calls
 *   inside synchronous `def` functions.
 */
export const pythonConsoleRuntime: IConsoleRuntime = {
  id: "python-pyodide",
  languages: ["python"],
  execute(code, _language, host, options): ConsoleExecutionHandle {
    const startTime = performance.now();
    let aborted = false;

    const onExternalAbort = () => {
      aborted = true;
    };
    options?.signal?.addEventListener("abort", onExternalAbort, { once: true });

    const abort = () => {
      aborted = true;
    };

    const promise = (async (): Promise<ConsoleExecutionResult> => {
      if (aborted || options?.signal?.aborted) {
        options?.signal?.removeEventListener("abort", onExternalAbort);
        return {
          success: false,
          output: "",
          error: "Execution stopped by user",
          aborted: true,
          transport: "async-rpc",
          durationMs: 0,
        };
      }

      try {
        host.emit(
          "system",
          "[Pyodide] Initializing WebAssembly Python runtime...",
        );
        const pyodide = await getPyodide();

        if (aborted) {
          return {
            success: false,
            output: "",
            error: "Execution stopped by user",
            aborted: true,
            transport: "async-rpc",
            durationMs: Math.round(performance.now() - startTime),
          };
        }

        const capturedOutput: string[] = [];

        pyodide.setStdout({
          batched: (msg: string) => {
            if (aborted) return;
            capturedOutput.push(msg);
            host.emit("log", msg);
          },
        });

        pyodide.setStderr({
          batched: (msg: string) => {
            if (aborted) return;
            capturedOutput.push(`[stderr] ${msg}`);
            host.emit("error", msg);
          },
        });

        // Keep synchronous stdin fallback for calls inside sync `def` functions
        if (typeof pyodide.setStdin === "function") {
          pyodide.setStdin({
            stdin: () => {
              if (aborted || typeof window === "undefined") return null;
              const value = window.prompt("Python input():");
              if (value === null) {
                host.emit("dialog", "[input] (cancelled)");
                return null;
              }
              host.emit("dialog", `[input] ${value}`);
              return value;
            },
          });
        }

        const canUseAsyncDialog =
          typeof host.prompt === "function" &&
          typeof pyodide.globals?.set === "function";

        let runnableCode = code;
        let boundJsPrompt = false;

        if (canUseAsyncDialog) {
          const rewritten = rewritePythonInputCalls(code);
          if (rewritten.hasSyncDefInputCall) {
            host.emit(
              "system",
              "Tip: Calls to input() inside a sync def function use the browser prompt fallback. Use `async def` to use Scripta's dialog.",
            );
          }
          if (rewritten.rewrittenCount > 0) {
            pyodide.globals!.set("__scripta_js_prompt__", (msg: unknown) => {
              if (aborted) return Promise.resolve(null);
              return host.prompt!(msg === undefined || msg === null ? "" : String(msg));
            });
            boundJsPrompt = true;
            runnableCode = `${PYTHON_INPUT_PRELUDE}\n${rewritten.code}`;
          }
        }

        try {
          const evalResult = await pyodide.runPythonAsync(runnableCode);
          const output =
            capturedOutput.length > 0
              ? capturedOutput.join("\n")
              : evalResult !== undefined
                ? String(evalResult)
                : "Python execution completed.";

          if (capturedOutput.length === 0 && !aborted) {
            host.emit("result", output);
          }

          return {
            success: !aborted,
            output,
            error: aborted ? "Execution stopped by user" : null,
            aborted: aborted || undefined,
            transport: "async-rpc",
            durationMs: Math.round(performance.now() - startTime),
          };
        } finally {
          if (boundJsPrompt && typeof pyodide.globals?.delete === "function") {
            pyodide.globals.delete("__scripta_js_prompt__");
          }
        }
      } catch (pyErr: unknown) {
        const errMsg = pyErr instanceof Error ? pyErr.message : String(pyErr);
        return {
          success: false,
          output: "",
          error: errMsg,
          transport: "async-rpc",
          durationMs: Math.round(performance.now() - startTime),
        };
      } finally {
        options?.signal?.removeEventListener("abort", onExternalAbort);
      }
    })();

    return { promise, abort };
  },
};
