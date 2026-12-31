import { describe, it, expect } from "vitest";
import {
  analyzeCellValue,
  getNumericColumns,
  splitHighlightSegments,
  toggleBooleanLiteral,
} from "../tableCellFormat";

describe("tableCellFormat", () => {
  describe("analyzeCellValue", () => {
    it("classifies empty values and keeps native JSON types when inferStringTypes is false", () => {
      expect(analyzeCellValue(null).kind).toBe("empty");
      expect(analyzeCellValue(undefined).kind).toBe("empty");
      expect(analyzeCellValue("").kind).toBe("empty");

      expect(analyzeCellValue(true)).toEqual({
        kind: "boolean",
        raw: true,
        boolValue: true,
        displayText: "true",
      });
      expect(analyzeCellValue(42)).toEqual({
        kind: "number",
        raw: 42,
        displayText: "42",
      });

      // Strings remain primitive in strict JSON mode
      expect(analyzeCellValue("true").kind).toBe("primitive");
      expect(analyzeCellValue("96.5").kind).toBe("primitive");
      expect(analyzeCellValue("null").kind).toBe("primitive");
      expect(analyzeCellValue("   ").kind).toBe("primitive");
    });

    it("infers semantic types for strings when inferStringTypes is true", () => {
      expect(analyzeCellValue("   ", { inferStringTypes: true }).kind).toBe(
        "empty",
      );
      expect(analyzeCellValue("null", { inferStringTypes: true })).toEqual({
        kind: "nullish",
        raw: "null",
        displayText: "null",
      });
      expect(analyzeCellValue("N/A", { inferStringTypes: true })).toEqual({
        kind: "nullish",
        raw: "N/A",
        displayText: "N/A",
      });
      expect(analyzeCellValue("NaN", { inferStringTypes: true }).kind).toBe(
        "nullish",
      );

      expect(analyzeCellValue("True", { inferStringTypes: true })).toEqual({
        kind: "boolean",
        raw: "True",
        boolValue: true,
        displayText: "True",
      });
      expect(analyzeCellValue("false", { inferStringTypes: true })).toEqual({
        kind: "boolean",
        raw: "false",
        boolValue: false,
        displayText: "false",
      });

      // Preserves exact numeric formatting (e.g. "91.0")
      expect(analyzeCellValue("91.0", { inferStringTypes: true })).toEqual({
        kind: "number",
        raw: "91.0",
        displayText: "91.0",
      });
      expect(analyzeCellValue("-12.5", { inferStringTypes: true }).kind).toBe(
        "number",
      );
      expect(analyzeCellValue("1.5e3", { inferStringTypes: true }).kind).toBe(
        "number",
      );

      // Leading-zero codes stay plain strings
      expect(analyzeCellValue("007", { inferStringTypes: true }).kind).toBe(
        "primitive",
      );
      expect(analyzeCellValue("01234", { inferStringTypes: true }).kind).toBe(
        "primitive",
      );
    });

    it("classifies shallow and complex arrays/objects", () => {
      expect(analyzeCellValue([1, 2, 3]).kind).toBe("shallow-array");
      expect(analyzeCellValue([1, 2, 3, 4, 5])).toMatchObject({
        kind: "complex",
        displayText: "Array (5 items)",
      });
      expect(analyzeCellValue({ a: 1, b: 2 }).kind).toBe("shallow-object");
      expect(
        analyzeCellValue({ a: 1, b: 2, c: 3, d: 4, e: 5 }),
      ).toMatchObject({
        kind: "complex",
        displayText: "Object (5 keys)",
      });
    });
  });

  describe("splitHighlightSegments", () => {
    it("returns a single plain segment for empty queries", () => {
      expect(splitHighlightSegments("Alice Nguyen", "")).toEqual([
        { text: "Alice Nguyen", match: false },
      ]);
      expect(splitHighlightSegments("Alice Nguyen", "   ")).toEqual([
        { text: "Alice Nguyen", match: false },
      ]);
    });

    it("splits multiple case-insensitive matches safely", () => {
      expect(splitHighlightSegments("QA Lead & qa ops", "qa")).toEqual([
        { text: "QA", match: true },
        { text: " Lead & ", match: false },
        { text: "qa", match: true },
        { text: " ops", match: false },
      ]);
    });

    it("treats regex special characters as literals", () => {
      expect(splitHighlightSegments("price [10.5] (USD)", "[10.5]")).toEqual([
        { text: "price ", match: false },
        { text: "[10.5]", match: true },
        { text: " (USD)", match: false },
      ]);
    });
  });

  describe("getNumericColumns", () => {
    it("detects columns that are predominantly numeric and ignores leading-zero codes", () => {
      const cols = ["id", "zip", "score", "name", "mixed"];
      const sample = [
        { id: "1", zip: "01234", score: "96.5", name: "Alice", mixed: "10" },
        { id: "2", zip: "00700", score: "91.0", name: "Bob", mixed: "N/A" },
        { id: "3", zip: "09876", score: "", name: "Charlie", mixed: "text" },
      ];
      const numeric = getNumericColumns(cols, sample, true);
      expect(numeric.has("id")).toBe(true);
      expect(numeric.has("score")).toBe(true);
      expect(numeric.has("zip")).toBe(false);
      expect(numeric.has("name")).toBe(false);
      expect(numeric.has("mixed")).toBe(false);
    });
  });

  describe("toggleBooleanLiteral", () => {
    it("toggles native booleans and preserves string casing and whitespace", () => {
      expect(toggleBooleanLiteral(true)).toBe("false");
      expect(toggleBooleanLiteral(false)).toBe("true");
      expect(toggleBooleanLiteral("true")).toBe("false");
      expect(toggleBooleanLiteral("false")).toBe("true");
      expect(toggleBooleanLiteral("TRUE")).toBe("FALSE");
      expect(toggleBooleanLiteral("FALSE")).toBe("TRUE");
      expect(toggleBooleanLiteral("True")).toBe("False");
      expect(toggleBooleanLiteral(" False ")).toBe(" True ");
    });
  });
});
