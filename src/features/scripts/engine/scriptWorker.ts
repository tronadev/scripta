import type {
  ScriptExecutionContextTab,
  ScriptMutationMode,
  ScriptWorkerResponse,
  ScriptWorkerRunPayload,
} from "../types/script.types";
import { SCRIPT_STDLIB } from "../stdlib";

type AsyncFunctionConstructor = new (
  ...args: string[]
) => (...fnArgs: unknown[]) => Promise<unknown>;

function getAsyncFunctionConstructor(): AsyncFunctionConstructor {
  return Object.getPrototypeOf(async function () {})
    .constructor as AsyncFunctionConstructor;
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

function formatValue(val: unknown): string {
  if (typeof val === "object" && val !== null) {
    try {
      return JSON.stringify(val, null, 2);
    } catch {
      return String(val);
    }
  }
  return String(val ?? "");
}

async function handleRunScript(
  payload: ScriptWorkerRunPayload,
): Promise<ScriptWorkerResponse> {
  const startTime = performance.now();
  const logs: string[] = [];

  const logCapture = (...args: unknown[]) => {
    logs.push(args.map((a) => formatValue(a)).join(" "));
  };

  try {
    const { code, inputsBuffer, contextBuffer, permissions } = payload;

    const decoder = new TextDecoder();
    const inputs = JSON.parse(decoder.decode(inputsBuffer)) as Record<
      string,
      unknown
    >;
    const contextRaw = JSON.parse(decoder.decode(contextBuffer)) as {
      target?: "tab" | "selection" | "none";
      currentTab?: ScriptExecutionContextTab | null;
      openTabs?: ScriptExecutionContextTab[];
    };

    let outputTabName = "";
    let outputLanguage: string | undefined;
    let outputContent = "";
    let mutationMode = "none" as ScriptMutationMode;

    const AsyncFunction = getAsyncFunctionConstructor();

    const targetMode = contextRaw.target || "tab";
    const activeSelectedText = contextRaw.currentTab?.selectedText || "";
    const activeContent = contextRaw.currentTab?.content || "";
    const targetText =
      targetMode === "selection"
        ? activeSelectedText
        : targetMode === "none"
          ? ""
          : activeContent;

    const networkAllowed = Boolean(permissions?.network);
    const guardedFetch = networkAllowed
      ? self.fetch.bind(self)
      : () => {
          throw new Error(
            "Network permission is disabled for this script. Enable 'Allow Network Access' in script settings.",
          );
        };

    const context = {
      target: targetMode,
      targetText,
      selectedText: activeSelectedText,
      currentTab: contextRaw.currentTab ?? null,
      getTab: (nameOrId: string) =>
        contextRaw.openTabs?.find(
          (t) => t.id === nameOrId || t.name === nameOrId,
        ) ?? null,
      getAllTabs: () => contextRaw.openTabs ?? [],
      createTab: (
        name: string,
        content: string,
        options?: { language?: string },
      ) => {
        mutationMode = "new-tab";
        outputTabName = name;
        outputContent = String(content ?? "");
        outputLanguage = options?.language;
      },
      replaceCurrentTab: (content?: string) => {
        mutationMode = "replace-tab";
        if (content !== undefined) {
          outputContent = String(content);
        }
      },
      replaceSelection: (content: string) => {
        mutationMode = "replace-selection";
        outputContent = String(content ?? "");
      },
      appendToCurrentTab: (content: string) => {
        mutationMode = "append-tab";
        outputContent = String(content ?? "");
      },
      log: logCapture,
      utils: SCRIPT_STDLIB,
      // Backward compatibility alias for v1 scripts
      functions: { ...SCRIPT_STDLIB },
      fetch: guardedFetch,
    };

    const runnerCode = `
      "use strict";
      ${code}
      if (typeof run !== 'function') {
        throw new Error('Script must define an "async function run(inputs, context) { ... }"');
      }
      return await run(inputs, context);
    `;

    const scriptFn = new AsyncFunction(
      "inputs",
      "context",
      ...SHADOWED_GLOBALS,
      runnerCode,
    );
    const scriptReturn = await scriptFn(
      inputs,
      context,
      ...SHADOWED_GLOBALS.map(() => undefined),
    );

    if (
      mutationMode === "none" &&
      scriptReturn !== undefined &&
      scriptReturn !== null
    ) {
      mutationMode = "new-tab";
      outputContent =
        typeof scriptReturn === "string"
          ? scriptReturn
          : JSON.stringify(scriptReturn, null, 2);
    }

    if (mutationMode === "new-tab" && !outputTabName) {
      outputTabName = "Script Output";
    }

    return {
      success: true,
      logs,
      outputTabName,
      outputContent,
      outputLanguage,
      mutationMode,
      replaceCurrentTab: mutationMode === "replace-tab",
      durationMs: Math.round(performance.now() - startTime),
    };
  } catch (err: unknown) {
    const errorMessage =
      err instanceof Error ? `${err.name}: ${err.message}` : String(err);
    logCapture("[Error]", errorMessage);

    return {
      success: false,
      logs,
      error: errorMessage,
      durationMs: Math.round(performance.now() - startTime),
    };
  }
}

self.onmessage = async (e: MessageEvent<ScriptWorkerRunPayload>) => {
  const response = await handleRunScript(e.data);
  self.postMessage(response);
};
