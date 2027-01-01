import { waitSabResponse } from "./sabBridge";
import type {
  ConsoleDialogKind,
  ConsoleDialogResult,
  ConsoleLogLevel,
  ConsoleMainToWorkerMessage,
  ConsoleTransportMode,
  ConsoleWorkerToMainMessage,
  SabChannelBuffers,
} from "./types";

export interface ConsoleEvalWorkerPayload {
  mode: "eval-console";
  code: string;
  transport?: ConsoleTransportMode;
  sab?: SabChannelBuffers;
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

function formatValue(value: unknown, seen = new WeakSet<object>()): string {
  if (value === null) return "null";
  if (value === undefined) return "undefined";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  if (typeof value === "bigint") return `${value.toString()}n`;
  if (typeof value === "symbol") return value.toString();
  if (typeof value === "function") {
    return `[Function: ${value.name || "anonymous"}]`;
  }
  if (value instanceof Error) {
    return value.stack ? `${value.name}: ${value.message}` : String(value);
  }
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? "Invalid Date" : value.toISOString();
  }
  if (value instanceof RegExp) {
    return value.toString();
  }
  if (typeof value === "object") {
    if (seen.has(value)) return "[Circular]";
    seen.add(value);
    if (value instanceof Map) {
      const entries = Array.from(value.entries())
        .map(([k, v]) => `${formatValue(k, seen)} => ${formatValue(v, seen)}`)
        .join(", ");
      return `Map(${value.size}) { ${entries} }`;
    }
    if (value instanceof Set) {
      const items = Array.from(value.values())
        .map((v) => formatValue(v, seen))
        .join(", ");
      return `Set(${value.size}) { ${items} }`;
    }
    try {
      const ancestors: object[] = [];
      return JSON.stringify(
        value,
        function (_key, val: unknown) {
          if (typeof val === "bigint") return `${val.toString()}n`;
          if (typeof val === "object" && val !== null) {
            while (ancestors.length > 0 && ancestors.at(-1) !== this) {
              ancestors.pop();
            }
            if (ancestors.includes(val) || (val !== value && seen.has(val))) {
              return "[Circular]";
            }
            ancestors.push(val);
          }
          return val;
        },
        2,
      );
    } catch {
      return String(value);
    }
  }
  return String(value);
}

function formatArgs(args: unknown[]): string {
  return args.map((arg) => formatValue(arg)).join(" ");
}

function formatTable(data: unknown): string {
  if (Array.isArray(data)) {
    if (data.length === 0) return "(empty array)";
    const isObjectRows = data.every(
      (item) =>
        typeof item === "object" && item !== null && !Array.isArray(item),
    );
    if (!isObjectRows) {
      const lines = data.map(
        (item, idx) => `${String(idx).padStart(4)} | ${formatValue(item)}`,
      );
      return ["(idx) | value", "------+------", ...lines].join("\n");
    }
    const records = data as Array<Record<string, unknown>>;
    const columns = Array.from(
      new Set(records.flatMap((row) => Object.keys(row))),
    );
    const widths: Record<string, number> = {};
    for (const col of columns) {
      widths[col] = col.length;
    }
    const formattedRows = records.map((row) =>
      columns.map((col) => {
        const cell = col in row ? formatValue(row[col]) : "";
        const singleLine = cell.replace(/\s+/g, " ");
        if (singleLine.length > widths[col]) widths[col] = singleLine.length;
        return singleLine;
      }),
    );
    const idxWidth = Math.max(5, String(records.length - 1).length);
    const header = [
      "(idx)".padEnd(idxWidth),
      ...columns.map((col) => col.padEnd(widths[col])),
    ].join(" | ");
    const separator = [
      "-".repeat(idxWidth),
      ...columns.map((col) => "-".repeat(widths[col])),
    ].join("-+-");
    const body = formattedRows.map((row, idx) =>
      [
        String(idx).padEnd(idxWidth),
        ...row.map((cell, cIdx) => cell.padEnd(widths[columns[cIdx]])),
      ].join(" | "),
    );
    return [header, separator, ...body].join("\n");
  }

  if (typeof data === "object" && data !== null) {
    const entries = Object.entries(data as Record<string, unknown>);
    if (entries.length === 0) return "(empty object)";
    const keyWidth = Math.max(
      3,
      ...entries.map(([key]) => key.length),
    );
    const header = `${"key".padEnd(keyWidth)} | value`;
    const sep = `${"-".repeat(keyWidth)}-+------`;
    const lines = entries.map(
      ([key, val]) => `${key.padEnd(keyWidth)} | ${formatValue(val).replace(/\s+/g, " ")}`,
    );
    return [header, sep, ...lines].join("\n");
  }

  return formatValue(data);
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

let nextRequestId = 1;
const pendingAsyncDialogs = new Map<
  number,
  { resolve: (value: ConsoleDialogResult) => void; promise: Promise<ConsoleDialogResult> }
>();

function postToMain(message: ConsoleWorkerToMainMessage): void {
  self.postMessage(message);
}

async function handleConsoleEval(
  payload: ConsoleEvalWorkerPayload,
): Promise<ConsoleEvalWorkerResponse> {
  const startTime = performance.now();
  const capturedLogs: string[] = [];
  const transport: ConsoleTransportMode =
    payload.transport === "sab-sync" && payload.sab ? "sab-sync" : "async-rpc";
  const sab = payload.sab;

  const timers = new Map<string, number>();
  const counters = new Map<string, number>();

  const emitEntry = (level: ConsoleLogLevel, message: string) => {
    if (level === "log" || level === "info" || level === "table") {
      capturedLogs.push(message);
    }
    postToMain({ type: "console-entry", level, message });
  };

  const consoleProxy = {
    log: (...args: unknown[]) => emitEntry("log", formatArgs(args)),
    info: (...args: unknown[]) => emitEntry("info", formatArgs(args)),
    warn: (...args: unknown[]) => emitEntry("warn", formatArgs(args)),
    error: (...args: unknown[]) => emitEntry("error", formatArgs(args)),
    debug: (...args: unknown[]) => emitEntry("debug", formatArgs(args)),
    table: (data: unknown) => emitEntry("table", formatTable(data)),
    clear: () => {
      capturedLogs.length = 0;
      postToMain({ type: "console-clear" });
    },
    assert: (condition?: unknown, ...args: unknown[]) => {
      if (!condition) {
        const msg = args.length > 0 ? formatArgs(args) : "Assertion failed";
        emitEntry("error", `Assertion failed: ${msg}`);
      }
    },
    time: (label = "default") => {
      timers.set(String(label), performance.now());
    },
    timeEnd: (label = "default") => {
      const key = String(label);
      const started = timers.get(key);
      if (started === undefined) {
        emitEntry("warn", `Timer '${key}' does not exist`);
        return;
      }
      timers.delete(key);
      emitEntry("info", `${key}: ${(performance.now() - started).toFixed(2)} ms`);
    },
    count: (label = "default") => {
      const key = String(label);
      const next = (counters.get(key) ?? 0) + 1;
      counters.set(key, next);
      emitEntry("info", `${key}: ${next}`);
    },
    countReset: (label = "default") => {
      counters.delete(String(label));
    },
  };

  const requestDialog = (
    kind: ConsoleDialogKind,
    message: unknown,
    defaultValue?: unknown,
  ): ConsoleDialogResult | Promise<ConsoleDialogResult> => {
    const requestId = nextRequestId++;
    const text = message === undefined ? "" : String(message);
    const defVal = defaultValue === undefined ? undefined : String(defaultValue);

    if (transport === "sab-sync" && sab) {
      postToMain({
        type: "dialog-request",
        requestId,
        kind,
        message: text,
        defaultValue: defVal,
        syncSab: true,
      });
      return waitSabResponse(sab);
    }

    let resolveFn!: (value: ConsoleDialogResult) => void;
    const promise = new Promise<ConsoleDialogResult>((resolve) => {
      resolveFn = resolve;
    });
    pendingAsyncDialogs.set(requestId, { resolve: resolveFn, promise });

    postToMain({
      type: "dialog-request",
      requestId,
      kind,
      message: text,
      defaultValue: defVal,
      syncSab: false,
    });

    return promise;
  };

  const promptFn = (message?: unknown, defaultValue?: unknown) =>
    requestDialog("prompt", message, defaultValue);
  const confirmFn = (message?: unknown) => requestDialog("confirm", message);
  const alertFn = (message?: unknown) => requestDialog("alert", message);

  try {
    const AsyncFunction = getAsyncFunctionConstructor();
    const evalFn = new AsyncFunction(
      ...SHADOWED_GLOBALS,
      "console",
      "prompt",
      "confirm",
      "alert",
      `"use strict";\n${payload.code}`,
    );
    const result: unknown = await evalFn(
      ...SHADOWED_GLOBALS.map(() => undefined),
      consoleProxy,
      promptFn,
      confirmFn,
      alertFn,
    );

    // Ensure any fire-and-forget async alerts complete before worker terminates
    if (pendingAsyncDialogs.size > 0) {
      await Promise.all(
        Array.from(pendingAsyncDialogs.values()).map((entry) => entry.promise),
      );
    }

    const output =
      capturedLogs.length > 0
        ? capturedLogs.join("\n")
        : result !== undefined
          ? formatValue(result)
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
  }
}

self.onmessage = (event: MessageEvent<ConsoleMainToWorkerMessage>) => {
  const data = event.data;
  if (!data) return;

  if ("type" in data && data.type === "dialog-response") {
    const pending = pendingAsyncDialogs.get(data.requestId);
    if (pending) {
      pendingAsyncDialogs.delete(data.requestId);
      pending.resolve(data.value);
    }
    return;
  }

  if ("mode" in data && data.mode === "eval-console") {
    void handleConsoleEval(data).then((response) => {
      postToMain(response);
    });
  }
};
