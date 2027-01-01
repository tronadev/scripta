import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { WorkerScriptEngine } from "../workerScriptEngine";
import type {
  ScriptWorkerResponse,
  ScriptWorkerRunPayload,
} from "../../types/script.types";

describe("WorkerScriptEngine", () => {
  const originalWorker = globalThis.Worker;
  let lastTerminate: ReturnType<typeof vi.fn> | null = null;

  beforeEach(() => {
    vi.useFakeTimers();
    lastTerminate = null;
  });

  afterEach(() => {
    vi.useRealTimers();
    globalThis.Worker = originalWorker;
  });

  function installMockWorker(
    behavior?: (
      worker: {
        onmessage: ((e: MessageEvent<ScriptWorkerResponse>) => void) | null;
        onerror: ((e: ErrorEvent) => void) | null;
      },
      payload: ScriptWorkerRunPayload,
      transfer?: Transferable[],
    ) => void,
  ) {
    class MockWorker {
      onmessage: ((e: MessageEvent<ScriptWorkerResponse>) => void) | null =
        null;
      onerror: ((e: ErrorEvent) => void) | null = null;
      terminate = vi.fn();
      postMessage = vi.fn(
        (payload: ScriptWorkerRunPayload, transfer?: Transferable[]) => {
          behavior?.(this, payload, transfer);
        },
      );

      constructor() {
        lastTerminate = this.terminate;
      }
    }
    globalThis.Worker = MockWorker as unknown as typeof Worker;
  }

  it("transfers buffers, forwards permissions, and resolves response", async () => {
    const captured: {
      payload: ScriptWorkerRunPayload | null;
      transfers: Transferable[] | undefined;
    } = { payload: null, transfers: undefined };

    installMockWorker((worker, payload, transfer) => {
      captured.payload = payload;
      captured.transfers = transfer;
      queueMicrotask(() => {
        worker.onmessage?.({
          data: {
            success: true,
            logs: ["ok"],
            outputContent: "RESULT",
            mutationMode: "replace-selection",
            durationMs: 5,
          },
        } as MessageEvent<ScriptWorkerResponse>);
      });
    });

    const engine = new WorkerScriptEngine();
    const handle = engine.execute({
      code: "async function run() {}",
      inputs: { k: "v" },
      target: "selection",
      permissions: { network: true },
      currentTab: { id: "t1", name: "a.md", language: "markdown", content: "hi" },
      openTabs: [],
    });

    const res = await handle.promise;
    expect(captured.transfers).toHaveLength(2);
    expect(captured.payload?.permissions).toEqual({ network: true });
    expect(res.success).toBe(true);
    expect(res.mutationMode).toBe("replace-selection");
    expect(lastTerminate).toHaveBeenCalledTimes(1);
  });

  it("supports active abort() and terminates worker immediately", async () => {
    installMockWorker();

    const engine = new WorkerScriptEngine();
    const handle = engine.execute({
      code: "while (true) {}",
      inputs: {},
      target: "none",
      currentTab: null,
      openTabs: [],
    });

    handle.abort();
    const res = await handle.promise;

    expect(res.success).toBe(false);
    expect(res.aborted).toBe(true);
    expect(lastTerminate).toHaveBeenCalledTimes(1);
  });

  it("enforces timeout and terminates hung worker", async () => {
    installMockWorker();

    const engine = new WorkerScriptEngine();
    const handle = engine.execute({
      code: "while (true) {}",
      inputs: {},
      target: "tab",
      currentTab: null,
      openTabs: [],
      timeoutMs: 5_000,
    });

    await vi.advanceTimersByTimeAsync(5_000);
    const res = await handle.promise;

    expect(res.success).toBe(false);
    expect(res.error).toContain("timed out");
    expect(lastTerminate).toHaveBeenCalledTimes(1);
  });
});
