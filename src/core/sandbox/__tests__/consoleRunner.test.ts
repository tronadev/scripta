import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { executeConsoleCodeInWorker } from "../consoleRunner";
import type {
  ConsoleEvalWorkerPayload,
  ConsoleEvalWorkerResponse,
} from "../consoleWorker";

interface MockWorkerHandle {
  terminate: ReturnType<typeof vi.fn>;
  postMessage: ReturnType<typeof vi.fn>;
}

describe("executeConsoleCodeInWorker", () => {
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
        onmessage: ((e: MessageEvent<ConsoleEvalWorkerResponse>) => void) | null;
        onerror: ((e: ErrorEvent) => void) | null;
      },
      payload: ConsoleEvalWorkerPayload,
    ) => void,
  ) {
    class MockWorker {
      onmessage: ((e: MessageEvent<ConsoleEvalWorkerResponse>) => void) | null =
        null;
      onerror: ((e: ErrorEvent) => void) | null = null;
      terminate = vi.fn();
      postMessage = vi.fn((payload: ConsoleEvalWorkerPayload) => {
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
    let received: ConsoleEvalWorkerPayload | null = null;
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
        } as MessageEvent<ConsoleEvalWorkerResponse>);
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
});
