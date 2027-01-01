import { describe, expect, it } from "vitest";
import { analyzeJsonForTables } from "../jsonTableUtils";
import {
  castJsonValue,
  computeJsonStats,
  deleteJsonTableColumn,
  deleteJsonTableRow,
  detectJsonIndent,
  formatJsonContent,
  minifyJsonContent,
  moveJsonTableColumn,
  renameJsonTableColumn,
  sortJsonContentKeys,
  sortJsonObjectKeys,
  updateJsonTableCell,
} from "../jsonTableOps";

describe("jsonTableOps", () => {
  describe("castJsonValue", () => {
    it("infers strict JSON primitives and nested structures", () => {
      expect(castJsonValue("null")).toBeNull();
      expect(castJsonValue("true")).toBe(true);
      expect(castJsonValue("false")).toBe(false);
      expect(castJsonValue("42")).toBe(42);
      expect(castJsonValue("-3.14")).toBe(-3.14);
      expect(castJsonValue("0")).toBe(0);
      expect(castJsonValue("[1,2]")).toEqual([1, 2]);
      expect(castJsonValue('{"a":1}')).toEqual({ a: 1 });
    });

    it("preserves leading-zero numeric strings as strings", () => {
      expect(castJsonValue("00123")).toBe("00123");
      expect(castJsonValue("0123456789")).toBe("0123456789");
      expect(castJsonValue("007")).toBe("007");
    });

    it("returns raw strings when smartCast is false", () => {
      expect(castJsonValue("true", false)).toBe("true");
      expect(castJsonValue("42", false)).toBe("42");
      expect(castJsonValue("null", false)).toBe("null");
    });
  });

  describe("mixed array sourceIndices mutations", () => {
    it("updates and deletes the true underlying array element", () => {
      const data = ["note", { id: 1, label: "A" }, null, { id: 2, label: "B" }, { id: 3, label: "C" }];
      const candidate = analyzeJsonForTables(data).candidates[0];

      // Row 1 in table is index 3 in raw array ({ id: 2, label: "B" })
      const updated = updateJsonTableCell(data, candidate, 1, "label", "B-edited") as unknown[];
      expect(updated[0]).toBe("note");
      expect(updated[2]).toBeNull();
      expect(updated[3]).toEqual({ id: 2, label: "B-edited" });

      const deleted = deleteJsonTableRow(data, candidate, 0) as unknown[];
      expect(deleted).toEqual(["note", null, { id: 2, label: "B" }, { id: 3, label: "C" }]);
    });
  });

  describe("dictionary _id mutations", () => {
    it("renames dictionary key in place when editing _id column", () => {
      const data = {
        alpha: { port: 3000 },
        beta: { port: 4000 },
      };
      const candidate = analyzeJsonForTables(data).candidates[0];

      const renamed = updateJsonTableCell(data, candidate, 0, "_id", "gamma") as Record<string, unknown>;
      expect(Object.keys(renamed)).toEqual(["gamma", "beta"]);
      expect(renamed.gamma).toEqual({ port: 3000 });
      expect((renamed.gamma as Record<string, unknown>)._id).toBeUndefined();

      // Reject duplicate key
      expect(updateJsonTableCell(data, candidate, 0, "_id", "beta")).toBeNull();
      // Reject renaming/deleting synthetic _id column
      expect(renameJsonTableColumn(data, candidate, "_id", "key")).toBeNull();
      expect(deleteJsonTableColumn(data, candidate, "_id")).toBeNull();
    });
  });

  describe("column operations", () => {
    it("renames a column preserving key order and rejects duplicate names", () => {
      const data = [
        { a: 1, b: 2, c: 3 },
        { a: 4, b: 5, c: 6 },
      ];
      const candidate = analyzeJsonForTables(data).candidates[0];

      const renamed = renameJsonTableColumn(data, candidate, "b", "middle") as Record<string, unknown>[];
      expect(Object.keys(renamed[0])).toEqual(["a", "middle", "c"]);
      expect(renamed[0].middle).toBe(2);

      expect(renameJsonTableColumn(data, candidate, "b", "a")).toBeNull();
    });

    it("moves columns left and right cleanly", () => {
      const data = [{ a: 1, b: 2, c: 3 }];
      const candidate = analyzeJsonForTables(data).candidates[0];

      const movedRight = moveJsonTableColumn(data, candidate, "a", "right") as Record<string, unknown>[];
      expect(Object.keys(movedRight[0])).toEqual(["b", "a", "c"]);

      const movedLeft = moveJsonTableColumn(data, candidate, "c", "left") as Record<string, unknown>[];
      expect(Object.keys(movedLeft[0])).toEqual(["a", "c", "b"]);
      expect(moveJsonTableColumn(data, candidate, "a", "left")).toBeNull();
    });
  });

  describe("formatting, sorting, and stats", () => {
    it("detects indentation and formats/minifies/sorts JSON", () => {
      expect(detectJsonIndent('{\n    "a": 1\n}')).toBe(4);
      expect(detectJsonIndent('{\n\t"a": 1\n}')).toBe("\t");
      expect(detectJsonIndent('{"a":1}')).toBeNull();

      expect(formatJsonContent('{"b":2,"a":1}', 2)).toBe('{\n  "b": 2,\n  "a": 1\n}');
      expect(formatJsonContent('{"b":2,"a":1}', "tab")).toBe('{\n\t"b": 2,\n\t"a": 1\n}');
      expect(minifyJsonContent('{\n  "a": 1\n}')).toBe('{"a":1}');
      expect(sortJsonObjectKeys({ z: 1, a: { d: 4, c: 3 }, arr: [{ b: 2, a: 1 }] })).toEqual({
        a: { c: 3, d: 4 },
        arr: [{ a: 1, b: 2 }],
        z: 1,
      });
      expect(sortJsonContentKeys('{"z":1,"a":2}', 2)).toBe('{\n  "a": 2,\n  "z": 1\n}');
      expect(formatJsonContent("{bad", 2)).toBeNull();
    });

    it("computes document statistics accurately", () => {
      const sample = { a: 1, nested: { b: [10, 20] } };
      const raw = JSON.stringify(sample, null, 2);
      const stats = computeJsonStats(sample, raw);

      expect(stats.keyCount).toBe(3); // a, nested, b
      expect(stats.maxDepth).toBe(3); // root(0) -> nested(1) -> b(2) -> 10(3)
      expect(stats.rawBytes).toBeGreaterThan(stats.minifiedBytes);
    });
  });
});
