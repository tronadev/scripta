import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  executeConsoleCodeInWorker,
  executeFunctionTestInWorker,
  executeScriptInWorker,
} from "../scriptRunner";
import type {
  ConsoleEvalWorkerResponse,
  FunctionTestWorkerResponse,
  ScriptMetadata,
  ScriptWorkerPayload,
  ScriptWorkerResponse,
  ScriptWorkerRunPayload,
} from "../../types/script.types";

const sampleScript: ScriptMetadata = {
  id: "sc-1",
  name: "Test Script",
  description: "Runs in worker",
  inputs: [],
  code: "async function run(inputs, context) { return inputs.val; }",
  createdAt: 1,
  updatedAt: 1,
};

type AnyWorkerResponse =
  | ScriptWorkerResponse
  | FunctionTestWorkerResponse
  | ConsoleEvalWorkerResponse;

interface MockWorkerInstance {
  onmessage: ((event: MessageEvent<AnyWorkerResponse>) => void) | null;
  onerror: ((err: ErrorEvent) => void) | null;
  postMessage: ReturnType<typeof vi.fn>;
  terminate: ReturnType<typeof vi.fn>;
}

describe("scriptRunner", () => {
  const originalWorker = globalThis.Worker;
  let lastWorker: MockWorkerInstance | null = null;

  beforeEach(() => {
    vi.useFakeTimers();
    lastWorker = null;
  });

  afterEach(() => {
    vi.useRealTimers();
    globalThis.Worker = originalWorker;
  });

  function installMockWorker(
    behavior?: (
      instance: MockWorkerInstance,
      payload: ScriptWorkerPayload,
      transfer?: Transferable[],
    ) => void,
  ) {
    class MockWorker {
      onmessage: ((event: MessageEvent<AnyWorkerResponse>) => void) | null =
        null;
      onerror: ((err: ErrorEvent) => void) | null = null;
      terminate = vi.fn();
      postMessage = vi.fn(
        (payload: ScriptWorkerPayload, transfer?: Transferable[]) => {
          behavior?.(this, payload, transfer);
        },
      );

      constructor() {
        const instance: MockWorkerInstance = {
          get onmessage() {
            return null;
          },
          set onmessage(_v) {},
          get onerror() {
            return null;
          },
          set onerror(_v) {},
          postMessage: this.postMessage,
          terminate: this.terminate,
        };
        lastWorker = instance;
      }
    }

    globalThis.Worker = MockWorker as unknown as typeof Worker;
  }

  it("transfers ArrayBuffers and resolves worker response while terminating worker", async () => {
    let receivedPayload: ScriptWorkerRunPayload | null = null;
    let receivedTransfers: Transferable[] | undefined;

    installMockWorker((instance, payload, transfer) => {
      if (payload.mode !== "test-function" && payload.mode !== "eval-console") {
        receivedPayload = payload;
      }
      receivedTransfers = transfer;
      queueMicrotask(() => {
        instance.onmessage?.({
          data: {
            success: true,
            logs: ["done"],
            outputTabName: "Out",
            outputContent: "hello",
            durationMs: 12,
          },
        } as MessageEvent<ScriptWorkerResponse>);
      });
    });

    const result = await executeScriptInWorker(
      sampleScript,
      [{ id: "f1", name: "fn", params: ["a"], code: "return a;", source: "custom" }],
      { val: "hello" },
      {
        currentTab: null,
        openTabs: [],
        target: "tab",
        sampleInputSnippet: "const inputs = { val: 'from-snippet' };",
        defaultInputs: { val: "" },
      },
    );

    expect(receivedPayload).not.toBeNull();
    expect(receivedTransfers).toHaveLength(2);
    const decodedInputs = JSON.parse(
      new TextDecoder().decode(receivedPayload!.inputsBuffer),
    );
    expect(decodedInputs).toEqual({ val: "hello" });
    expect(receivedPayload!.sampleInputSnippet).toBe(
      "const inputs = { val: 'from-snippet' };",
    );
    expect(receivedPayload!.defaultInputs).toEqual({ val: "" });
    expect(receivedPayload!.usedFunctions).toEqual([
      { name: "fn", params: ["a"], code: "return a;" },
    ]);

    expect(result.success).toBe(true);
    expect(result.outputContent).toBe("hello");
    expect(lastWorker?.terminate).toHaveBeenCalledTimes(1);
  });

  it("resolves gracefully on worker.onerror and terminates worker", async () => {
    installMockWorker((instance) => {
      queueMicrotask(() => {
        instance.onerror?.({ message: "Syntax boom" } as ErrorEvent);
      });
    });

    const result = await executeScriptInWorker(
      sampleScript,
      [],
      {},
      { currentTab: null, openTabs: [] },
    );

    expect(result.success).toBe(false);
    expect(result.error).toBe("Syntax boom");
    expect(result.logs[0]).toContain("[Worker Error]");
    expect(lastWorker?.terminate).toHaveBeenCalledTimes(1);
  });

  it("times out after 30 seconds and terminates worker", async () => {
    installMockWorker();

    const promise = executeScriptInWorker(
      sampleScript,
      [],
      {},
      { currentTab: null, openTabs: [] },
    );

    await vi.advanceTimersByTimeAsync(30000);
    const result = await promise;

    expect(result.success).toBe(false);
    expect(result.error).toContain("timed out");
    expect(result.durationMs).toBe(30000);
    expect(lastWorker?.terminate).toHaveBeenCalledTimes(1);
  });

  it("handles Worker constructor failure cleanly", async () => {
    class FailingWorker {
      constructor() {
        throw new Error("Worker blocked by CSP");
      }
    }
    globalThis.Worker = FailingWorker as unknown as typeof Worker;

    const result = await executeScriptInWorker(
      sampleScript,
      [],
      {},
      { currentTab: null, openTabs: [] },
    );

    expect(result.success).toBe(false);
    expect(result.error).toBe("Worker blocked by CSP");
    expect(result.logs[0]).toContain("[Runner Error]");
  });

  describe("executeFunctionTestInWorker", () => {
    it("sends test-function payload without transfers and resolves result", async () => {
      let receivedPayload: ScriptWorkerPayload | null = null;
      let receivedTransfers: Transferable[] | undefined;

      installMockWorker((instance, payload, transfer) => {
        receivedPayload = payload;
        receivedTransfers = transfer;
        queueMicrotask(() => {
          instance.onmessage?.({
            data: {
              mode: "test-function",
              success: true,
              output: "HELLO",
              error: null,
              durationMs: 4,
            },
          } as MessageEvent<FunctionTestWorkerResponse>);
        });
      });

      const res = await executeFunctionTestInWorker({
        name: "upper",
        code: "return s.toUpperCase();",
        paramNames: ["s"],
        sampleInput: '["hello"]',
      });

      expect(receivedPayload).toEqual({
        mode: "test-function",
        name: "upper",
        code: "return s.toUpperCase();",
        paramNames: ["s"],
        sampleInput: '["hello"]',
      });
      expect(receivedTransfers).toBeUndefined();
      expect(res).toEqual({ success: true, output: "HELLO", error: null });
      expect(lastWorker?.terminate).toHaveBeenCalledTimes(1);
    });

    it("times out after 10 seconds and terminates worker", async () => {
      installMockWorker();

      const promise = executeFunctionTestInWorker({
        name: "hang",
        code: "while (true) {}",
        paramNames: [],
        sampleInput: "",
      });

      await vi.advanceTimersByTimeAsync(10_000);
      const res = await promise;

      expect(res.success).toBe(false);
      expect(res.output).toBe("");
      expect(res.error).toContain("timed out (10s limit)");
      expect(lastWorker?.terminate).toHaveBeenCalledTimes(1);
    });

    it("resolves worker error response cleanly", async () => {
      installMockWorker((instance) => {
        queueMicrotask(() => {
          instance.onerror?.({ message: "Worker crashed" } as ErrorEvent);
        });
      });

      const res = await executeFunctionTestInWorker({
        name: "boom",
        code: "throw new Error('x');",
        paramNames: [],
        sampleInput: "",
      });

      expect(res).toEqual({
        success: false,
        output: "",
        error: "Worker crashed",
      });
      expect(lastWorker?.terminate).toHaveBeenCalledTimes(1);
    });
  });

  describe("executeConsoleCodeInWorker", () => {
    it("sends eval-console payload and resolves worker output", async () => {
      let receivedPayload: ScriptWorkerPayload | null = null;

      installMockWorker((instance, payload) => {
        receivedPayload = payload;
        queueMicrotask(() => {
          instance.onmessage?.({
            data: {
              mode: "eval-console",
              success: true,
              output: "42",
              error: null,
              durationMs: 1,
            },
          } as MessageEvent<ConsoleEvalWorkerResponse>);
        });
      });

      const res = await executeConsoleCodeInWorker("console.log(42);");

      expect(receivedPayload).toEqual({
        mode: "eval-console",
        code: "console.log(42);",
      });
      expect(res).toEqual({ success: true, output: "42", error: null });
      expect(lastWorker?.terminate).toHaveBeenCalledTimes(1);
    });
  });
});
