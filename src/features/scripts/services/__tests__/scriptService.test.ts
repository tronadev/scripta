import { describe, it, expect, vi, beforeEach } from "vitest";

const { executeScriptInWorkerMock } = vi.hoisted(() => ({
  executeScriptInWorkerMock: vi.fn(),
}));

vi.mock("../../engine/scriptRunner", () => ({
  executeScriptInWorker: executeScriptInWorkerMock,
  executeFunctionTestInWorker: vi.fn(),
}));

vi.mock("../../../../core/utils/idbStorage", () => ({
  loadScriptFunctions: vi.fn().mockResolvedValue([]),
  saveScriptFunction: vi.fn().mockResolvedValue(undefined),
  deleteScriptFunction: vi.fn().mockResolvedValue(undefined),
  loadScripts: vi.fn().mockResolvedValue([]),
  saveScript: vi.fn().mockResolvedValue(undefined),
  deleteScript: vi.fn().mockResolvedValue(undefined),
}));

import { ScriptService } from "../scriptService";
import type {
  ScriptEmbeddedFunction,
  ScriptFunction,
  ScriptMetadata,
} from "../../types/script.types";

function makeEmbedded(
  overrides: Partial<ScriptEmbeddedFunction> = {},
): ScriptEmbeddedFunction {
  return {
    id: "fn-1",
    name: "formatTitle",
    params: ["text"],
    code: "return text.trim().toUpperCase();",
    source: "custom",
    ...overrides,
  };
}

function makeStandalone(overrides: Partial<ScriptFunction> = {}): ScriptFunction {
  return {
    id: "std-1",
    name: "slugify",
    description: "Slugifies text",
    params: ["str"],
    code: "return str.toLowerCase().replace(/\\s+/g, '-');",
    isBuiltin: true,
    createdAt: 1000,
    updatedAt: 1000,
    ...overrides,
  };
}

describe("ScriptService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("findUnusedFunctions", () => {
    it("detects dot access, bracket access, and direct calls", () => {
      const fns = [
        makeEmbedded({ id: "1", name: "dotFn" }),
        makeEmbedded({ id: "2", name: "bracketFn" }),
        makeEmbedded({ id: "3", name: "directFn" }),
        makeEmbedded({ id: "4", name: "unusedFn" }),
        makeEmbedded({ id: "5", name: "   " }),
      ];

      const code = `
        const a = context.functions.dotFn(1);
        const b = context.functions["bracketFn"](2);
        const c = directFn(a, b);
        return c;
      `;

      const { used, unused } = ScriptService.findUnusedFunctions(code, fns);
      expect(used.map((f) => f.name)).toEqual(["dotFn", "bracketFn", "directFn"]);
      expect(unused.map((f) => f.name)).toEqual(["unusedFn"]);
    });

    it("escapes regex special characters in function names safely", () => {
      const fns = [makeEmbedded({ id: "1", name: "fmt$date" })];
      const { used, unused } = ScriptService.findUnusedFunctions(
        `context.functions["fmt$date"](now);`,
        fns,
      );
      expect(used).toHaveLength(1);
      expect(unused).toHaveLength(0);
    });
  });

  describe("isOrphanedFunction & resolveEmbeddedFunction", () => {
    const standalone = [makeStandalone()];
    const otherScripts: ScriptMetadata[] = [
      {
        id: "sc-other",
        name: "Helper Pack",
        description: "",
        inputs: [],
        code: "",
        createdAt: 1,
        updatedAt: 1,
        functions: [
          makeEmbedded({
            id: "sfn-1",
            name: "fromScript",
            code: "return 42;",
            source: "custom",
          }),
        ],
      },
    ];

    it("identifies non-orphaned functions with local, standalone, or cross-script code", () => {
      expect(
        ScriptService.isOrphanedFunction(makeEmbedded(), [], []),
      ).toBe(false);
      expect(
        ScriptService.isOrphanedFunction(
          makeEmbedded({ id: "std-1", name: "slugify", code: "" }),
          standalone,
          [],
        ),
      ).toBe(false);
      expect(
        ScriptService.isOrphanedFunction(
          makeEmbedded({ id: "sfn-1", name: "fromScript", code: "" }),
          [],
          otherScripts,
        ),
      ).toBe(false);
      expect(
        ScriptService.isOrphanedFunction(
          makeEmbedded({ id: "missing", name: "missingFn", code: "" }),
          standalone,
          otherScripts,
        ),
      ).toBe(true);
    });

    it("resolves missing embedded code from standalone or other scripts", () => {
      const fromStandalone = ScriptService.resolveEmbeddedFunction(
        makeEmbedded({ id: "std-1", name: "slugify", code: "", params: [] }),
        standalone,
        otherScripts,
      );
      expect(fromStandalone.code).toBe(standalone[0].code);
      expect(fromStandalone.source).toBe("builtin");
      expect(fromStandalone.params).toEqual(["str"]);

      const fromScript = ScriptService.resolveEmbeddedFunction(
        makeEmbedded({ id: "sfn-1", name: "fromScript", code: "" }),
        standalone,
        otherScripts,
      );
      expect(fromScript.code).toBe("return 42;");
      expect(fromScript.source).toBe("script");
      expect(fromScript.sourceScriptId).toBe("sc-other");
      expect(fromScript.sourceScriptName).toBe("Helper Pack");
    });
  });

  describe("generateSampleInputTemplate", () => {
    it("generates empty inputs template when no inputs are defined", () => {
      const tpl = ScriptService.generateSampleInputTemplate([]);
      expect(tpl).toContain("const inputs = {};");
      expect(tpl).toContain("return await run(inputs, context);");
    });

    it("generates typed defaults for int, boolean, dropdown, datetime, tab, and string", () => {
      const tpl = ScriptService.generateSampleInputTemplate([
        { name: "count", label: "Count", type: "int", defaultValue: 5 },
        { name: "flag", label: "Flag", type: "boolean", defaultValue: true },
        {
          name: "mode",
          label: "Mode",
          type: "dropdown",
          options: ["fast", "safe"],
        },
        { name: "when", label: "When", type: "datetime" },
        { name: "targetTab", label: "Tab", type: "tab" },
        { name: "prefix", label: "Prefix", type: "string", defaultValue: "hi" },
      ]);

      expect(tpl).toContain("count: 5,");
      expect(tpl).toContain("flag: true,");
      expect(tpl).toContain('mode: "fast",');
      expect(tpl).toContain("when: ");
      expect(tpl).toContain('targetTab: "Current Tab",');
      expect(tpl).toContain('prefix: "hi",');
    });
  });

  describe("toRawJsonString & parseRawJson", () => {
    it("round-trips raw script schema with function references only", () => {
      const json = ScriptService.toRawJsonString({
        name: "My Script",
        description: "Does work",
        author: "Dev",
        version: "2.0.0",
        group: "Utils",
        target: "selection",
        inputs: [{ name: "n", label: "N", type: "int" }],
        functions: [makeEmbedded()],
        sampleInput: "{}",
        code: "async function run() {}",
      });

      const parsed = ScriptService.parseRawJson(json);
      expect(parsed.name).toBe("My Script");
      expect(parsed.target).toBe("selection");
      expect(parsed.group).toBe("Utils");
      expect(parsed.functions).toHaveLength(1);
      // Embedded code must NOT be serialized into raw JSON function refs
      expect("code" in parsed.functions[0]).toBe(false);
    });

    it("throws on invalid JSON or missing required name", () => {
      expect(() => ScriptService.parseRawJson("not json")).toThrow();
      expect(() => ScriptService.parseRawJson("null")).toThrow(
        "JSON must be a valid object.",
      );
      expect(() => ScriptService.parseRawJson('{"description":"x"}')).toThrow(
        "Field 'name' is required",
      );
    });
  });

  describe("resolveEmbeddedFunctions", () => {
    it("prefers existing embedded, then standalone, then cross-script, then fallback stub", () => {
      const current = [makeEmbedded({ id: "cur-1", name: "existingFn", code: "return 1;" })];
      const standalone = [makeStandalone()];
      const scripts: ScriptMetadata[] = [
        {
          id: "sc-2",
          name: "Pack",
          description: "",
          inputs: [],
          code: "",
          createdAt: 1,
          updatedAt: 1,
          functions: [
            makeEmbedded({ id: "x-1", name: "crossFn", code: "return 9;" }),
          ],
        },
      ];

      const resolved = ScriptService.resolveEmbeddedFunctions(
        [
          { id: "cur-1", name: "existingFn", source: "custom" },
          { id: "std-1", name: "slugify", source: "builtin" },
          {
            id: "x-1",
            name: "crossFn",
            source: "script",
            sourceScriptId: "sc-2",
          },
          { id: "stub-1", name: "unknownFn", source: "custom" },
        ],
        standalone,
        scripts,
        current,
      );

      expect(resolved[0].code).toBe("return 1;");
      expect(resolved[1].code).toBe(standalone[0].code);
      expect(resolved[2].code).toBe("return 9;");
      expect(resolved[2].sourceScriptName).toBe("Pack");
      expect(resolved[3].code).toBe("return '';");
    });
  });

  describe("executeTestRun", () => {
    const baseScript: ScriptMetadata = {
      id: "sc-run",
      name: "Runner",
      description: "",
      inputs: [{ name: "greeting", label: "Greeting", type: "string", defaultValue: "hi" }],
      functions: [makeEmbedded()],
      code: "async function run(inputs) { return inputs.greeting; }",
      createdAt: 1,
      updatedAt: 1,
    };

    it("parses strict JSON sample input on main thread without sending snippet", async () => {
      executeScriptInWorkerMock.mockResolvedValue({
        success: true,
        logs: [],
        durationMs: 2,
      });

      await ScriptService.executeTestRun(
        baseScript,
        '{"greeting":"hello"}',
        [],
        null,
      );

      expect(executeScriptInWorkerMock).toHaveBeenCalledWith(
        baseScript,
        baseScript.functions,
        { greeting: "hello" },
        {
          currentTab: null,
          openTabs: [],
          target: "tab",
        },
      );
    });

    it("forwards non-JSON sample snippet to worker with defaultInputs", async () => {
      executeScriptInWorkerMock.mockResolvedValue({
        success: true,
        logs: [],
        durationMs: 5,
      });

      const snippet = "const inputs = { greeting: 'yo' };";
      await ScriptService.executeTestRun(baseScript, snippet, [], null);

      expect(executeScriptInWorkerMock).toHaveBeenCalledWith(
        baseScript,
        baseScript.functions,
        {},
        {
          currentTab: null,
          openTabs: [],
          target: "tab",
          sampleInputSnippet: snippet,
          defaultInputs: { greeting: "hi" },
        },
      );
    });
  });
});
