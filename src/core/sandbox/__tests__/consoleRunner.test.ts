import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  createConsoleWorkerExecution,
  executeConsoleCodeInWorker,
} from "../consoleRunner";
import type {
  ConsoleHostPort,
  ConsoleMainToWorkerMessage,
  ConsoleWorkerToMainMessage,
} from "../types";

interface MockWorkerHandle {
  terminate: ReturnType<typeof vi.fn>;
  postMessage: ReturnType<typeof vi.fn>;
}

describe("consoleRunner", () => {
  const originalWorker = globalThis.Worker;
  let lastHandle: MockWorkerHandle | null = null;

  beforeEach(() => {
    vi.useFakeTimers();
    lastHandle = null;
  });

  afterEach(() => {
    vi.useRealTimers();
    globalThis.Worker = originalWorker;
  });

  function installMockWorker(
    behavior?: (
      worker: {
        onmessage: ((e: MessageEvent<ConsoleWorkerToMainMessage>) => void) | null;
        onerror: ((e: ErrorEvent) => void) | null;
      },
      payload: ConsoleMainToWorkerMessage,
    ) => void,
  ) {
    class MockWorker {
      onmessage: ((e: MessageEvent<ConsoleWorkerToMainMessage>) => void) | null =
        null;
      onerror: ((e: ErrorEvent) => void) | null = null;
      terminate = vi.fn();
      postMessage = vi.fn((payload: ConsoleMainToWorkerMessage) => {
        behavior?.(this, payload);
      });

      constructor() {
        lastHandle = {
          terminate: this.terminate,
          postMessage: this.postMessage,
        };
      }
    }

    globalThis.Worker = MockWorker as unknown as typeof Worker;
  }

  it("posts eval-console payload, resolves output, and terminates worker", async () => {
    let received: ConsoleMainToWorkerMessage | null = null;
    installMockWorker((worker, payload) => {
      received = payload;
      queueMicrotask(() => {
        worker.onmessage?.({
          data: {
            mode: "eval-console",
            success: true,
            output: "42",
            error: null,
            durationMs: 2,
          },
        } as MessageEvent<ConsoleWorkerToMainMessage>);
      });
    });

    const result = await executeConsoleCodeInWorker("console.log(42);");

    expect(received).toEqual({
      mode: "eval-console",
      code: "console.log(42);",
    });
    expect(result).toEqual({
      success: true,
      output: "42",
      error: null,
    });
    expect(lastHandle?.terminate).toHaveBeenCalledTimes(1);
  });

  it("terminates worker and returns timeout error when exceeded", async () => {
    installMockWorker();

    const promise = executeConsoleCodeInWorker("while (true) {}", 5_000);
    await vi.advanceTimersByTimeAsync(5_000);
    const result = await promise;

    expect(result).toEqual({
      success: false,
      output: "",
      error: "Execution timed out (5s limit)",
    });
    expect(lastHandle?.terminate).toHaveBeenCalledTimes(1);
  });

  it("handles worker errors and constructor failures gracefully", async () => {
    installMockWorker((worker) => {
      queueMicrotask(() => {
        worker.onerror?.({ message: "Boom" } as ErrorEvent);
      });
    });

    const errRes = await executeConsoleCodeInWorker("throw 1;");
    expect(errRes).toEqual({ success: false, output: "", error: "Boom" });
    expect(lastHandle?.terminate).toHaveBeenCalledTimes(1);

    class FailingWorker {
      constructor() {
        throw new Error("Blocked");
      }
    }
    globalThis.Worker = FailingWorker as unknown as typeof Worker;

    const initRes = await executeConsoleCodeInWorker("1+1");
    expect(initRes).toEqual({ success: false, output: "", error: "Blocked" });
  });

  it("streams console entries, clear events, and pauses timer during dialog requests", async () => {
    let workerRef: {
      onmessage: ((e: MessageEvent<ConsoleWorkerToMainMessage>) => void) | null;
    } | null = null;
    const sentMessages: ConsoleMainToWorkerMessage[] = [];

    installMockWorker((worker, payload) => {
      workerRef = worker;
      sentMessages.push(payload);
    });

    const events: string[] = [];
    let resolvePrompt!: (val: string | null) => void;
    const host: ConsoleHostPort = {
      emit: (level, message) => events.push(`${level}:${message}`),
      clear: () => events.push("clear"),
      prompt: () =>
        new Promise<string | null>((resolve) => {
          resolvePrompt = resolve;
        }),
    };

    const handle = createConsoleWorkerExecution(
      'const age = prompt("Age?"); console.log(age);',
      { timeoutMs: 2_000, host, preferSab: false },
    );

    // Code was rewritten to await prompt in async-rpc mode
    expect(sentMessages[0]).toEqual({
      mode: "eval-console",
      code: 'const age = await prompt("Age?"); console.log(age);',
    });

    // Stream console clear + info
    workerRef!.onmessage?.({
      data: { type: "console-clear" },
    } as MessageEvent<ConsoleWorkerToMainMessage>);
    workerRef!.onmessage?.({
      data: { type: "console-entry", level: "warn", message: "Heads up" },
    } as MessageEvent<ConsoleWorkerToMainMessage>);

    // Trigger dialog request
    workerRef!.onmessage?.({
      data: {
        type: "dialog-request",
        requestId: 7,
        kind: "prompt",
        message: "Age?",
        syncSab: false,
      },
    } as MessageEvent<ConsoleWorkerToMainMessage>);

    // Advance well beyond timeout while user is still typing
    await vi.advanceTimersByTimeAsync(15_000);
    expect(lastHandle?.terminate).not.toHaveBeenCalled();

    // User replies
    resolvePrompt("20");
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();

    expect(sentMessages[1]).toEqual({
      type: "dialog-response",
      requestId: 7,
      value: "20",
    });

    workerRef!.onmessage?.({
      data: {
        mode: "eval-console",
        success: true,
        output: "20",
        error: null,
        durationMs: 12,
      },
    } as MessageEvent<ConsoleWorkerToMainMessage>);

    const res = await handle.promise;
    expect(res.success).toBe(true);
    expect(events).toEqual(["clear", "warn:Heads up"]);
  });

  it("supports immediate abort()", async () => {
    installMockWorker();
    const handle = createConsoleWorkerExecution("while (true) {}", {
      timeoutMs: 10_000,
    });
    handle.abort();
    const res = await handle.promise;
    expect(res.aborted).toBe(true);
    expect(res.success).toBe(false);
    expect(lastHandle?.terminate).toHaveBeenCalledTimes(1);
  });

  it("falls back to null/false with warning in headless mode", async () => {
    let workerRef: {
      onmessage: ((e: MessageEvent<ConsoleWorkerToMainMessage>) => void) | null;
    } | null = null;
    const sentMessages: ConsoleMainToWorkerMessage[] = [];
    installMockWorker((worker, payload) => {
      workerRef = worker;
      sentMessages.push(payload);
    });

    const emitted: string[] = [];
    const handle = createConsoleWorkerExecution('prompt("Name?");', {
      host: {
        emit: (level, msg) => emitted.push(`${level}:${msg}`),
        clear: () => {},
      },
      preferSab: false,
    });

    workerRef!.onmessage?.({
      data: {
        type: "dialog-request",
        requestId: 1,
        kind: "prompt",
        message: "Name?",
        syncSab: false,
      },
    } as MessageEvent<ConsoleWorkerToMainMessage>);

    await Promise.resolve();
    await Promise.resolve();

    expect(emitted[0]).toContain("Headless mode");
    expect(sentMessages[1]).toEqual({
      type: "dialog-response",
      requestId: 1,
      value: null,
    });

    handle.abort();
    await handle.promise;
  });
});
