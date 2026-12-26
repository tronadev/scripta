import type {
  ConsoleEvalWorkerPayload,
  ConsoleEvalWorkerResponse,
  FunctionTestWorkerPayload,
  FunctionTestWorkerResponse,
  ScriptWorkerPayload,
  ScriptWorkerResponse,
  ScriptWorkerRunPayload,
} from "../types/script.types";

type AsyncFunctionConstructor = new (
  ...args: string[]
) => (...fnArgs: unknown[]) => Promise<unknown>;

function getAsyncFunctionConstructor(): AsyncFunctionConstructor {
  return Object.getPrototypeOf(async function () {})
    .constructor as AsyncFunctionConstructor;
}

function formatTestOutput(result: unknown): string {
  if (typeof result === "object" && result !== null) {
    try {
      return JSON.stringify(result, null, 2);
    } catch {
      return String(result);
    }
  }
  return String(result ?? "");
}

async function handleFunctionTest(
  payload: FunctionTestWorkerPayload,
): Promise<FunctionTestWorkerResponse> {
  const startTime = performance.now();
  const fnName = payload.name.trim() || "func";
  const trimmedInput = payload.sampleInput.trim();

  try {
    const AsyncFunction = getAsyncFunctionConstructor();
    const targetFn = new AsyncFunction(...payload.paramNames, payload.code);

    let result: unknown;
    const isSnippet =
      trimmedInput.includes("return") ||
      trimmedInput.includes("const ") ||
      trimmedInput.includes("let ") ||
      trimmedInput.includes("var ") ||
      trimmedInput.includes(`${fnName}(`);

    if (isSnippet) {
      const runnerFn = new AsyncFunction(fnName, trimmedInput);
      result = await runnerFn(targetFn);
    } else {
      let parsedArgs: unknown[] = [];
      if (trimmedInput.startsWith("[") && trimmedInput.endsWith("]")) {
        try {
          parsedArgs = JSON.parse(trimmedInput) as unknown[];
        } catch {
          const evalFn = new Function(`return (${trimmedInput});`);
          parsedArgs = evalFn() as unknown[];
        }
      } else if (trimmedInput.length > 0) {
        const evalFn = new Function(`return [${trimmedInput}];`);
        parsedArgs = evalFn() as unknown[];
      }

      if (!Array.isArray(parsedArgs)) {
        parsedArgs = [parsedArgs];
      }

      result = await targetFn(...parsedArgs);
    }

    return {
      mode: "test-function",
      success: true,
      output: formatTestOutput(result),
      error: null,
      durationMs: Math.round(performance.now() - startTime),
    };
  } catch (err: unknown) {
    return {
      mode: "test-function",
      success: false,
      output: "",
      error: err instanceof Error ? err.message : String(err),
      durationMs: Math.round(performance.now() - startTime),
    };
  }
}

async function evaluateSampleInputSnippet(
  snippet: string,
  defaultInputs: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const trimmed = snippet.trim();
  if (!trimmed) {
    return { ...defaultInputs };
  }

  if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      const evalFn = new Function(`return (${trimmed});`);
      const evaluated = evalFn() as unknown;
      if (
        evaluated &&
        typeof evaluated === "object" &&
        !Array.isArray(evaluated)
      ) {
        return evaluated as Record<string, unknown>;
      }
    }
    return { ...defaultInputs };
  }

  try {
    const AsyncFunction = getAsyncFunctionConstructor();
    const runnerFn = new AsyncFunction(
      "context",
      `
      let inputs = {};
      try {
        ${trimmed}
        if (typeof inputs !== 'undefined' && inputs && typeof inputs === 'object') {
          return inputs;
        }
      } catch (e) {
        // fallback
      }
      return inputs;
    `,
    );
    const evalResult = await runnerFn({});
    if (
      evalResult &&
      typeof evalResult === "object" &&
      !Array.isArray(evalResult)
    ) {
      return evalResult as Record<string, unknown>;
    }
  } catch {
    return { ...defaultInputs };
  }

  return { ...defaultInputs };
}

async function handleRunScript(
  payload: ScriptWorkerRunPayload,
): Promise<ScriptWorkerResponse> {
  const startTime = performance.now();
  const logs: string[] = [];

  const logCapture = (...args: unknown[]) => {
    logs.push(
      args
        .map((arg) => {
          if (typeof arg === "object" && arg !== null) {
            try {
              return JSON.stringify(arg, null, 2);
            } catch {
              return String(arg);
            }
          }
          return String(arg);
        })
        .join(" "),
    );
  };

  try {
    const {
      code,
      usedFunctions,
      inputsBuffer,
      contextBuffer,
      sampleInputSnippet,
      defaultInputs,
    } = payload;

    // Decode inputs and context from ArrayBuffer
    const decoder = new TextDecoder();
    let inputs = JSON.parse(decoder.decode(inputsBuffer)) as Record<
      string,
      unknown
    >;
    const contextRaw = JSON.parse(decoder.decode(contextBuffer)) as {
      target?: "tab" | "selection";
      currentTab?: { selectedText?: string; content?: string } | null;
      openTabs?: Array<{ id: string; name: string }>;
    };

    // Evaluate sample input snippet strictly inside the isolated worker
    if (sampleInputSnippet !== undefined) {
      inputs = await evaluateSampleInputSnippet(
        sampleInputSnippet,
        defaultInputs ?? {},
      );
    }

    let tabOutputName = "";
    let tabOutputContent = "";
    let isReplaceCurrent = false;

    const AsyncFunction = getAsyncFunctionConstructor();

    // Construct callable helper functions map
    const fnMap: Record<string, (...args: unknown[]) => unknown> = {};
    for (const fn of usedFunctions) {
      try {
        fnMap[fn.name] = new AsyncFunction(...fn.params, fn.code);
      } catch (compileErr) {
        logCapture(
          `[Warn] Failed to compile helper function "${fn.name}":`,
          compileErr,
        );
      }
    }

    // Determine target content (whole content vs selection)
    const targetMode = contextRaw.target || "tab";
    const activeSelectedText = contextRaw.currentTab?.selectedText || "";
    const activeContent = contextRaw.currentTab?.content || "";
    const targetText =
      targetMode === "selection" ? activeSelectedText : activeContent;

    // Build execution context object
    const context = {
      target: targetMode,
      targetText,
      selectedText: activeSelectedText,
      currentTab: contextRaw.currentTab,
      getTab: (nameOrId: string) => {
        return (
          contextRaw.openTabs?.find(
            (t) => t.id === nameOrId || t.name === nameOrId,
          ) || null
        );
      },
      getAllTabs: () => contextRaw.openTabs || [],
      createTab: (name: string, content: string) => {
        tabOutputName = name;
        tabOutputContent = content;
      },
      replaceCurrentTab: (content?: string) => {
        isReplaceCurrent = true;
        if (content !== undefined) {
          tabOutputContent = content;
        }
      },
      log: logCapture,
      functions: fnMap,
      fetch: self.fetch.bind(self),
    };

    // User script entrypoint wrapper
    // Code should contain async function run(inputs, context) { ... }
    const runnerCode = `
      ${code}
      if (typeof run !== 'function') {
        throw new Error('Script must define an "async function run(inputs, context) { ... }"');
      }
      return await run(inputs, context);
    `;

    const scriptFn = new AsyncFunction("inputs", "context", runnerCode);
    const scriptReturn = await scriptFn(inputs, context);

    // If script returned string/data and didn't explicitly call createTab or replaceCurrentTab,
    // default to creating tab with return value
    if (
      !tabOutputContent &&
      scriptReturn !== undefined &&
      scriptReturn !== null
    ) {
      if (typeof scriptReturn === "string") {
        tabOutputContent = scriptReturn;
      } else {
        tabOutputContent = JSON.stringify(scriptReturn, null, 2);
      }
    }

    if (!tabOutputName) {
      tabOutputName = "Script Output";
    }

    const durationMs = Math.round(performance.now() - startTime);

    return {
      success: true,
      logs,
      outputTabName: tabOutputName,
      outputContent: tabOutputContent,
      replaceCurrentTab: isReplaceCurrent,
      durationMs,
    };
  } catch (err: unknown) {
    const durationMs = Math.round(performance.now() - startTime);
    const errorMessage =
      err instanceof Error ? `${err.name}: ${err.message}` : String(err);
    logCapture("[Error]", errorMessage);

    return {
      success: false,
      logs,
      error: errorMessage,
      durationMs,
    };
  }
}

async function handleConsoleEval(
  payload: ConsoleEvalWorkerPayload,
): Promise<ConsoleEvalWorkerResponse> {
  const startTime = performance.now();
  const capturedLogs: string[] = [];
  const originalLog = console.log;

  const formatArg = (arg: unknown): string => {
    if (typeof arg === "object" && arg !== null) {
      try {
        return JSON.stringify(arg);
      } catch {
        return String(arg);
      }
    }
    return String(arg);
  };

  console.log = (...args: unknown[]) => {
    capturedLogs.push(args.map(formatArg).join(" "));
  };

  try {
    const evalFn = new Function(payload.code);
    const result: unknown = await evalFn();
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

self.onmessage = async (e: MessageEvent<ScriptWorkerPayload>) => {
  if (e.data.mode === "test-function") {
    const response = await handleFunctionTest(e.data);
    self.postMessage(response);
    return;
  }

  if (e.data.mode === "eval-console") {
    const response = await handleConsoleEval(e.data);
    self.postMessage(response);
    return;
  }

  const response = await handleRunScript(e.data);
  self.postMessage(response);
};
