import { describe, it, expect } from "vitest";
import { detectDelimiter, parseCsv, tableToCsv } from "../csvParser";

describe("csvParser", () => {
  describe("detectDelimiter", () => {
    it("detects comma, tab, semicolon, and pipe delimiters", () => {
      expect(detectDelimiter("a,b,c\n1,2,3")).toBe(",");
      expect(detectDelimiter("a\tb\tc\n1\t2\t3")).toBe("\t");
      expect(detectDelimiter("a;b;c\n1;2;3")).toBe(";");
      expect(detectDelimiter("a|b|c\n1|2|3")).toBe("|");
    });

    it("ignores delimiters inside quoted fields", () => {
      expect(detectDelimiter('name;note\n"a,b,c";ok')).toBe(";");
    });

    it("defaults to comma for empty input", () => {
      expect(detectDelimiter("")).toBe(",");
      expect(detectDelimiter("   \n  ")).toBe(",");
    });
  });

  describe("parseCsv", () => {
    it("returns empty structure for blank input", () => {
      expect(parseCsv("")).toEqual({
        columns: [],
        rows: [],
        delimiter: ",",
        rowCount: 0,
      });
    });

    it("parses quoted fields, escaped quotes, and multiline values", () => {
      const input = [
        'name,description,score',
        '"Alice","Says ""hi"", loudly",10',
        '"Bob","Line 1\nLine 2",20',
      ].join("\r\n");

      const parsed = parseCsv(input);
      expect(parsed.columns).toEqual(["name", "description", "score"]);
      expect(parsed.rowCount).toBe(2);
      expect(parsed.rows[0]).toEqual({
        name: "Alice",
        description: 'Says "hi", loudly',
        score: "10",
      });
      expect(parsed.rows[1]).toEqual({
        name: "Bob",
        description: "Line 1\nLine 2",
        score: "20",
      });
    });

    it("deduplicates duplicate and blank column headers", () => {
      const parsed = parseCsv("name,name,,name\n1,2,3,4");
      expect(parsed.columns).toEqual(["name", "name_2", "Column_3", "name_3"]);
      expect(parsed.rows[0]).toEqual({
        name: "1",
        name_2: "2",
        Column_3: "3",
        name_3: "4",
      });
    });

    it("fills missing trailing cells with empty string", () => {
      const parsed = parseCsv("a,b,c\n1");
      expect(parsed.rows[0]).toEqual({ a: "1", b: "", c: "" });
    });

    it("honors custom delimiter", () => {
      const parsed = parseCsv("a|b\n1|2", "|");
      expect(parsed.delimiter).toBe("|");
      expect(parsed.rows).toEqual([{ a: "1", b: "2" }]);
    });
  });

  describe("tableToCsv", () => {
    it("serializes and escapes values according to RFC 4180", () => {
      const csv = tableToCsv(
        ["name", "note", "meta"],
        [
          { name: "Alice", note: 'a, "b"', meta: { ok: true } },
          { name: "Bob", note: "line1\nline2", meta: null },
        ],
      );
      expect(csv).toBe(
        [
          "name,note,meta",
          'Alice,"a, ""b""","{""ok"":true}"',
          'Bob,"line1\nline2",',
        ].join("\r\n"),
      );
    });
  });
});
