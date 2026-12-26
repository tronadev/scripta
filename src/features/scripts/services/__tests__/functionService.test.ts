import { describe, it, expect, vi, beforeEach } from "vitest";

const { executeFunctionTestInWorkerMock } = vi.hoisted(() => ({
  executeFunctionTestInWorkerMock: vi.fn(),
}));

vi.mock("../../engine/scriptRunner", () => ({
  executeFunctionTestInWorker: executeFunctionTestInWorkerMock,
  executeScriptInWorker: vi.fn(),
}));

vi.mock("../../../../core/utils/idbStorage", () => ({
  loadScriptFunctions: vi.fn().mockResolvedValue([]),
  saveScriptFunction: vi.fn().mockResolvedValue(undefined),
  deleteScriptFunction: vi.fn().mockResolvedValue(undefined),
  loadScripts: vi.fn().mockResolvedValue([]),
  saveScript: vi.fn().mockResolvedValue(undefined),
  deleteScript: vi.fn().mockResolvedValue(undefined),
}));

import { FunctionService } from "../functionService";

describe("FunctionService.executeTestRun", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("delegates execution to worker with sanitized parameter names", async () => {
    executeFunctionTestInWorkerMock.mockResolvedValue({
      success: true,
      output: "RESULT",
      error: null,
    });

    const res = await FunctionService.executeTestRun(
      "  formatText  ",
      "return text.toUpperCase();",
      [
        { name: " text ", description: "input" },
        { name: "   ", description: "empty" },
      ],
      '["result"]',
    );

    expect(executeFunctionTestInWorkerMock).toHaveBeenCalledWith({
      name: "formatText",
      code: "return text.toUpperCase();",
      paramNames: ["text"],
      sampleInput: '["result"]',
    });
    expect(res).toEqual({
      success: true,
      output: "RESULT",
      error: null,
    });
  });

  it("falls back to 'func' when name is blank", async () => {
    executeFunctionTestInWorkerMock.mockResolvedValue({
      success: false,
      output: "",
      error: "Boom",
    });

    const res = await FunctionService.executeTestRun("   ", "throw 1;", [], "");

    expect(executeFunctionTestInWorkerMock).toHaveBeenCalledWith({
      name: "func",
      code: "throw 1;",
      paramNames: [],
      sampleInput: "",
    });
    expect(res.success).toBe(false);
    expect(res.error).toBe("Boom");
  });
});
