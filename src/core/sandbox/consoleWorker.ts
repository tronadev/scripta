export interface ConsoleEvalWorkerPayload {
  mode: "eval-console";
  code: string;
}

export interface ConsoleEvalWorkerResponse {
  mode: "eval-console";
  success: boolean;
  output: string;
  error: string | null;
  durationMs: number;
}

type AsyncFunctionConstructor = new (
  ...args: string[]
) => (...fnArgs: unknown[]) => Promise<unknown>;

function getAsyncFunctionConstructor(): AsyncFunctionConstructor {
  return Object.getPrototypeOf(async function () {})
    .constructor as AsyncFunctionConstructor;
}

function formatArg(arg: unknown): string {
  if (typeof arg === "object" && arg !== null) {
    try {
      return JSON.stringify(arg);
    } catch {
      return String(arg);
    }
  }
  return String(arg);
}

const SHADOWED_GLOBALS = [
  "indexedDB",
  "caches",
  "BroadcastChannel",
  "importScripts",
  "WebSocket",
  "EventSource",
  "XMLHttpRequest",
  "fetch",
  "self",
  "globalThis",
] as const;

async function handleConsoleEval(
  payload: ConsoleEvalWorkerPayload,
): Promise<ConsoleEvalWorkerResponse> {
  const startTime = performance.now();
  const capturedLogs: string[] = [];
  const originalLog = console.log;

  console.log = (...args: unknown[]) => {
    capturedLogs.push(args.map(formatArg).join(" "));
  };

  try {
    const AsyncFunction = getAsyncFunctionConstructor();
    const evalFn = new AsyncFunction(
      ...SHADOWED_GLOBALS,
      `"use strict";\n${payload.code}`,
    );
    const result: unknown = await evalFn(
      ...SHADOWED_GLOBALS.map(() => undefined),
    );
    const output =
      capturedLogs.length > 0
        ? capturedLogs.join("\n")
        : result !== undefined
          ? formatArg(result)
          : "Execution completed (undefined)";

    return {
      mode: "eval-console",
      success: true,
      output,
      error: null,
      durationMs: Math.round(performance.now() - startTime),
    };
  } catch (err: unknown) {
    return {
      mode: "eval-console",
      success: false,
      output: capturedLogs.join("\n"),
      error: err instanceof Error ? err.message : String(err),
      durationMs: Math.round(performance.now() - startTime),
    };
  } finally {
    console.log = originalLog;
  }
}

self.onmessage = async (event: MessageEvent<ConsoleEvalWorkerPayload>) => {
  if (event.data?.mode === "eval-console") {
    const response = await handleConsoleEval(event.data);
    self.postMessage(response);
  }
};
