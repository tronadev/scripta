import type {
  ConsoleEvalWorkerPayload,
  ConsoleEvalWorkerResponse,
  FunctionTestWorkerPayload,
  FunctionTestWorkerResponse,
  ScriptEmbeddedFunction,
  ScriptExecutionContextTab,
  ScriptFunction,
  ScriptMetadata,
  ScriptRunResult,
  ScriptWorkerPayload,
  ScriptWorkerResponse,
  ScriptWorkerRunPayload,
} from "../types/script.types";

export interface RunScriptContextOptions {
  currentTab: ScriptExecutionContextTab | null;
  openTabs: ScriptExecutionContextTab[];
  target?: "tab" | "selection";
  sampleInputSnippet?: string;
  defaultInputs?: Record<string, unknown>;
}

export interface RunFunctionTestResult {
  success: boolean;
  output: string;
  error: string | null;
}

const DEFAULT_SCRIPT_TIMEOUT_MS = 30_000;
const DEFAULT_FUNCTION_TEST_TIMEOUT_MS = 10_000;

function runWorkerTask<TResponse>(
  payload: ScriptWorkerPayload,
  timeoutMs: number,
  transfer: Transferable[] | undefined,
  onTimeout: () => TResponse,
  onError: (message: string) => TResponse,
  onInitError: (message: string) => TResponse,
): Promise<TResponse> {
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
      worker = new Worker(new URL("./scriptWorker.ts", import.meta.url), {
        type: "module",
      });

      timer = setTimeout(() => {
        if (!isSettled) {
          isSettled = true;
          cleanup();
          resolve(onTimeout());
        }
      }, timeoutMs);

      worker.onmessage = (event: MessageEvent<TResponse>) => {
        if (!isSettled) {
          isSettled = true;
          cleanup();
          resolve(event.data);
        }
      };

      worker.onerror = (err: ErrorEvent) => {
        if (!isSettled) {
          isSettled = true;
          cleanup();
          resolve(onError(err.message));
        }
      };

      if (transfer && transfer.length > 0) {
        worker.postMessage(payload, transfer);
      } else {
        worker.postMessage(payload);
      }
    } catch (err: unknown) {
      if (!isSettled) {
        isSettled = true;
        cleanup();
        const msg = err instanceof Error ? err.message : String(err);
        resolve(onInitError(msg));
      }
    }
  });
}

export async function executeScriptInWorker(
  script: ScriptMetadata,
  usedFunctionsList: (ScriptFunction | ScriptEmbeddedFunction)[],
  inputs: Record<string, unknown>,
  contextOptions: RunScriptContextOptions,
): Promise<ScriptRunResult> {
  const { sampleInputSnippet, defaultInputs, ...workerContextOptions } =
    contextOptions;
  const encoder = new TextEncoder();
  const inputsBuffer = encoder.encode(JSON.stringify(inputs)).buffer;
  const contextBuffer = encoder.encode(
    JSON.stringify(workerContextOptions),
  ).buffer;

  const usedFunctions = usedFunctionsList.map((fn) => ({
    name: fn.name,
    params: fn.params,
    code: fn.code,
  }));

  const payload: ScriptWorkerRunPayload = {
    mode: "run-script",
    code: script.code,
    usedFunctions,
    inputsBuffer,
    contextBuffer,
    ...(sampleInputSnippet !== undefined
      ? { sampleInputSnippet, defaultInputs }
      : {}),
  };

  return runWorkerTask<ScriptWorkerResponse>(
    payload,
    DEFAULT_SCRIPT_TIMEOUT_MS,
    [inputsBuffer, contextBuffer],
    () => ({
      success: false,
      logs: ["[Timeout] Script execution exceeded 30-second time limit."],
      error: "Execution timed out (30s limit)",
      durationMs: DEFAULT_SCRIPT_TIMEOUT_MS,
    }),
    (message) => ({
      success: false,
      logs: [`[Worker Error] ${message}`],
      error: message,
      durationMs: 0,
    }),
    (message) => ({
      success: false,
      logs: [`[Runner Error] Failed to initialize worker: ${message}`],
      error: message,
      durationMs: 0,
    }),
  );
}

export async function executeFunctionTestInWorker(
  params: {
    name: string;
    code: string;
    paramNames: string[];
    sampleInput: string;
  },
  timeoutMs = DEFAULT_FUNCTION_TEST_TIMEOUT_MS,
): Promise<RunFunctionTestResult> {
  const payload: FunctionTestWorkerPayload = {
    mode: "test-function",
    name: params.name,
    code: params.code,
    paramNames: params.paramNames,
    sampleInput: params.sampleInput,
  };

  const response = await runWorkerTask<FunctionTestWorkerResponse>(
    payload,
    timeoutMs,
    undefined,
    () => ({
      mode: "test-function",
      success: false,
      output: "",
      error: `Execution timed out (${Math.round(timeoutMs / 1000)}s limit)`,
      durationMs: timeoutMs,
    }),
    (message) => ({
      mode: "test-function",
      success: false,
      output: "",
      error: message,
      durationMs: 0,
    }),
    (message) => ({
      mode: "test-function",
      success: false,
      output: "",
      error: message,
      durationMs: 0,
    }),
  );

  return {
    success: response.success,
    output: response.output,
    error: response.error,
  };
}

export async function executeConsoleCodeInWorker(
  code: string,
  timeoutMs = DEFAULT_FUNCTION_TEST_TIMEOUT_MS,
): Promise<RunFunctionTestResult> {
  const payload: ConsoleEvalWorkerPayload = {
    mode: "eval-console",
    code,
  };

  const response = await runWorkerTask<ConsoleEvalWorkerResponse>(
    payload,
    timeoutMs,
    undefined,
    () => ({
      mode: "eval-console",
      success: false,
      output: "",
      error: `Execution timed out (${Math.round(timeoutMs / 1000)}s limit)`,
      durationMs: timeoutMs,
    }),
    (message) => ({
      mode: "eval-console",
      success: false,
      output: "",
      error: message,
      durationMs: 0,
    }),
    (message) => ({
      mode: "eval-console",
      success: false,
      output: "",
      error: message,
      durationMs: 0,
    }),
  );

  return {
    success: response.success,
    output: response.output,
    error: response.error,
  };
}
