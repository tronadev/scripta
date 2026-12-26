import { describe, it, expect } from "vitest";
import {
  buildDecorationMap,
  computeMergeSpanMap,
} from "../csvDecorationEngine";
import type { CsvDecorationRule } from "../../types/csvDecoration.types";

describe("csvDecorationEngine", () => {
  describe("computeMergeSpanMap", () => {
    const columns = ["id", "name", "note"];

    it("returns empty map when mode is none or rows are empty", () => {
      expect(
        computeMergeSpanMap([{ id: "1", name: "A", note: "" }], columns, {
          mode: "none",
        }),
      ).toEqual({});
      expect(computeMergeSpanMap([], columns, { mode: "empty" })).toEqual({});
    });

    it("merges consecutive empty cells downward per column in empty mode", () => {
      const rows = [
        { id: "1", name: "Alpha", note: "x" },
        { id: "", name: "", note: "y" },
        { id: "", name: "Beta", note: "" },
      ];
      const map = computeMergeSpanMap(rows, columns, { mode: "empty" });
      expect(map[0].id.rowSpan).toBe(3);
      expect(map[1].id.rowSpan).toBe(0);
      expect(map[2].id.rowSpan).toBe(0);
      expect(map[0].name.rowSpan).toBe(2);
      expect(map[1].name.rowSpan).toBe(0);
      expect(map[2].name.rowSpan).toBe(1);
      expect(map[0].note.rowSpan).toBe(1);
      expect(map[1].note.rowSpan).toBe(2);
      expect(map[2].note.rowSpan).toBe(0);
    });

    it("merges matching consecutive ID groups and empty cells inside group in id mode", () => {
      const rows = [
        { id: "G1", name: "A", note: "first" },
        { id: "G1", name: "", note: "second" },
        { id: "G2", name: "B", note: "" },
      ];
      const map = computeMergeSpanMap(rows, columns, {
        mode: "id",
        idColumn: "id",
      });
      expect(map[0].id.rowSpan).toBe(2);
      expect(map[1].id.rowSpan).toBe(0);
      expect(map[2].id.rowSpan).toBe(1);
      expect(map[0].name.rowSpan).toBe(2);
      expect(map[1].name.rowSpan).toBe(0);
      expect(map[0].note.rowSpan).toBe(1);
      expect(map[1].note.rowSpan).toBe(1);
    });
  });

  describe("buildDecorationMap", () => {
    const columns = ["status", "message"];
    const rows = [
      { status: "ERROR", message: "Disk full" },
      { status: "OK", message: "No error found" },
      { status: "WARN", message: "High CPU" },
    ];

    it("matches case-insensitively across all columns and gives priority to earlier rules", () => {
      const rules: CsvDecorationRule[] = [
        {
          id: "r1",
          enabled: true,
          scope: "column",
          scopeColumn: "status",
          pattern: "error",
          target: "row",
          style: { background: "#ff0000" },
        },
        {
          id: "r2",
          enabled: true,
          scope: "all",
          pattern: "error",
          target: "row",
          style: { background: "#00ff00" },
        },
      ];

      const result = buildDecorationMap(rules, rows, columns);
      expect(result.rows.get(0)).toEqual({ background: "#ff0000" });
      expect(result.rows.get(1)).toEqual({ background: "#00ff00" });
      expect(result.rows.has(2)).toBe(false);
    });

    it("supports regex cell/index matching and skips invalid regex or disabled rules", () => {
      const rules: CsvDecorationRule[] = [
        {
          id: "invalid",
          enabled: true,
          scope: "all",
          pattern: "[unclosed",
          isRegex: true,
          target: "row",
          style: { bold: true },
        },
        {
          id: "disabled",
          enabled: false,
          scope: "all",
          pattern: "CPU",
          target: "row",
          style: { italic: true },
        },
        {
          id: "cell-match",
          enabled: true,
          scope: "column",
          scopeColumn: "status",
          pattern: "^(warn|error)$",
          isRegex: true,
          target: "cell",
          style: { bold: true },
        },
        {
          id: "index-match",
          enabled: true,
          scope: "all",
          pattern: "CPU",
          target: "index",
          style: { underline: true },
        },
      ];

      const result = buildDecorationMap(rules, rows, columns);
      expect(result.rows.size).toBe(0);
      expect(result.cells.get("0:status")).toEqual({ bold: true });
      expect(result.cells.get("2:status")).toEqual({ bold: true });
      expect(result.indexCells.get(2)).toEqual({ underline: true });
    });
  });
});
