import { describe, expect, it } from "vitest";
import { analyzeJsonForTables } from "../jsonTableUtils";

describe("analyzeJsonForTables", () => {
  it("handles root arrays of objects with sourceIndices", () => {
    const analysis = analyzeJsonForTables([
      { id: 1, name: "Alpha" },
      { id: 2, name: "Beta", extra: true },
    ]);

    expect(analysis.isTableCompatible).toBe(true);
    expect(analysis.candidates).toHaveLength(1);
    expect(analysis.candidates[0].id).toBe("root");
    expect(analysis.candidates[0].columns).toEqual(["id", "name", "extra"]);
    expect(analysis.candidates[0].sourceIndices).toEqual([0, 1]);
  });

  it("tracks original indices for mixed arrays containing non-objects", () => {
    const analysis = analyzeJsonForTables([
      "header-note",
      { id: 10, name: "First" },
      null,
      { id: 20, name: "Second" },
      { id: 30, name: "Third" },
    ]);

    expect(analysis.isTableCompatible).toBe(true);
    expect(analysis.candidates[0].rows).toHaveLength(3);
    expect(analysis.candidates[0].sourceIndices).toEqual([1, 3, 4]);
  });

  it("rejects arrays where fewer than half of items are objects", () => {
    const analysis = analyzeJsonForTables(["a", "b", "c", { id: 1 }]);
    expect(analysis.isTableCompatible).toBe(false);
    expect(analysis.candidates).toHaveLength(0);
  });

  it("extracts records dictionary with sourceKeys and selects largest candidate", () => {
    const analysis = analyzeJsonForTables({
      svcA: { port: 3000, enabled: true },
      svcB: { port: 4000, enabled: false },
    });

    expect(analysis.isTableCompatible).toBe(true);
    expect(analysis.candidates[0].id).toBe("__dictionary__");
    expect(analysis.candidates[0].columns).toEqual(["_id", "port", "enabled"]);
    expect(analysis.candidates[0].sourceKeys).toEqual(["svcA", "svcB"]);
  });

  it("selects the property array with the highest row count by default", () => {
    const analysis = analyzeJsonForTables({
      shortcuts: [{ key: "Ctrl+S" }],
      languages: [
        { id: "md" },
        { id: "js" },
        { id: "ts" },
      ],
    });

    expect(analysis.isTableCompatible).toBe(true);
    expect(analysis.candidates[analysis.defaultCandidateIndex].id).toBe(
      "languages",
    );
  });
});
