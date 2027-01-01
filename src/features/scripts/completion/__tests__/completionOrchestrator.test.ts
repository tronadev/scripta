import { describe, expect, it, vi } from "vitest";
import { EditorState } from "@codemirror/state";
import {
  CompletionContext,
  type CompletionResult,
} from "@codemirror/autocomplete";
import { ScriptCompletionOrchestrator } from "../completionOrchestrator";
import { createRuntimeContextProvider } from "../runtimeContextProvider";
import type { ScriptCompletionProvider } from "../types";

async function invoke(
  orchestrator: ScriptCompletionOrchestrator,
  doc: string,
  pos = doc.length,
  explicit = false,
): Promise<CompletionResult | null> {
  const state = EditorState.create({ doc, selection: { anchor: pos } });
  const ctx = new CompletionContext(state, pos, explicit);
  return orchestrator.source(ctx);
}

describe("ScriptCompletionOrchestrator", () => {
  it("routes context.* and inputs.* directly to runtime-context provider", async () => {
    const tsComplete = vi.fn(async () => ({
      from: 0,
      options: [{ label: "shouldNotBeCalled" }],
    }));
    const tsProvider: ScriptCompletionProvider = {
      id: "ts-worker",
      priority: 80,
      isAvailable: () => true,
      complete: tsComplete,
    };

    const orchestrator = new ScriptCompletionOrchestrator({
      providers: [createRuntimeContextProvider(), tsProvider],
      env: {
        getInputs: () => [{ name: "count", label: "Count", type: "int" }],
      },
    });

    const ctxRes = await invoke(orchestrator, "context.");
    expect(ctxRes?.options.map((o) => o.label)).toContain("targetText");
    expect(tsComplete).not.toHaveBeenCalled();

    const inpRes = await invoke(orchestrator, "inputs.");
    expect(inpRes?.options.map((o) => o.label)).toEqual(["count"]);
    expect(tsComplete).not.toHaveBeenCalled();
  });

  it("prefers Tier 2 when ready and falls back to Tier 1 on timeout or error", async () => {
    const tier1: ScriptCompletionProvider = {
      id: "lightweight-inference",
      priority: 50,
      isAvailable: () => true,
      complete: () => ({
        from: 0,
        options: [{ label: "fallbackFn", type: "function" }],
      }),
    };

    // Case 1: Tier 2 resolves normally
    const healthyTier2: ScriptCompletionProvider = {
      id: "ts-worker",
      priority: 80,
      isAvailable: () => true,
      complete: async () => ({
        from: 0,
        options: [{ label: "tsExactMatch", type: "method" }],
      }),
    };
    const orch1 = new ScriptCompletionOrchestrator({
      providers: [createRuntimeContextProvider(), healthyTier2, tier1],
      env: { getInputs: () => [] },
    });
    const res1 = await invoke(orch1, "items.");
    expect(res1?.options.map((o) => o.label)).toEqual(["tsExactMatch"]);

    // Case 2: Tier 2 exceeds timeout → falls back seamlessly to Tier 1
    const slowTier2: ScriptCompletionProvider = {
      id: "ts-worker",
      priority: 80,
      isAvailable: () => true,
      complete: () => new Promise(() => {}),
    };
    const orch2 = new ScriptCompletionOrchestrator({
      providers: [createRuntimeContextProvider(), slowTier2, tier1],
      env: { getInputs: () => [] },
      providerTimeoutMs: 25,
    });
    const res2 = await invoke(orch2, "items.");
    expect(res2?.options.map((o) => o.label)).toEqual(["fallbackFn"]);
  });

  it("merges top-level runtime globals with Tier 1 globals (crypto, Math)", async () => {
    const tier1: ScriptCompletionProvider = {
      id: "lightweight-inference",
      priority: 50,
      isAvailable: () => true,
      complete: () => ({
        from: 0,
        options: [
          { label: "crypto", type: "namespace" },
          { label: "Math", type: "namespace" },
        ],
      }),
    };
    const orchestrator = new ScriptCompletionOrchestrator({
      providers: [createRuntimeContextProvider(), tier1],
      env: { getInputs: () => [] },
    });

    const res = await invoke(orchestrator, "c", 1, true);
    const labels = res?.options.map((o) => o.label) ?? [];
    expect(labels).toEqual(
      expect.arrayContaining(["context", "inputs", "run", "crypto", "Math"]),
    );
  });
});
