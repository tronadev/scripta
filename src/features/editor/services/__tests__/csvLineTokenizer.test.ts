import { describe, it, expect } from "vitest";
import {
  getColumnAtOffset,
  parseCsvHeaderNames,
  tokenizeCsvLine,
} from "../csvLineTokenizer";

describe("csvLineTokenizer", () => {
  it("tokenizes simple comma-delimited lines with accurate offsets", () => {
    const tokens = tokenizeCsvLine("1,Alice,96.5", ",");
    expect(tokens.hasUnclosedQuote).toBe(false);
    expect(tokens.columnCount).toBe(3);
    expect(tokens.delimiters).toEqual([1, 7]);
    expect(tokens.fields).toEqual([
      { index: 0, from: 0, to: 1, value: "1", isQuoted: false },
      { index: 1, from: 2, to: 7, value: "Alice", isQuoted: false },
      { index: 2, from: 8, to: 12, value: "96.5", isQuoted: false },
    ]);
  });

  it("handles quoted delimiters and escaped double quotes", () => {
    const line = '"a,b","say ""hi""",10';
    const tokens = tokenizeCsvLine(line, ",");
    expect(tokens.hasUnclosedQuote).toBe(false);
    expect(tokens.columnCount).toBe(3);
    expect(tokens.fields.map((f) => f.value)).toEqual([
      "a,b",
      'say "hi"',
      "10",
    ]);
    expect(tokens.fields[0].isQuoted).toBe(true);
    expect(tokens.fields[2].isQuoted).toBe(false);
  });

  it("detects unclosed quotes", () => {
    const tokens = tokenizeCsvLine('1,"unterminated,value', ",");
    expect(tokens.hasUnclosedQuote).toBe(true);
    expect(tokens.columnCount).toBe(2);
  });

  it("resolves active column at cursor offset and parses header names", () => {
    const line = "1,Alice,Platform";
    const tokens = tokenizeCsvLine(line, ",");
    expect(getColumnAtOffset(tokens, 0)?.index).toBe(0);
    expect(getColumnAtOffset(tokens, 4)?.index).toBe(1);
    expect(getColumnAtOffset(tokens, line.length)?.index).toBe(2);

    expect(parseCsvHeaderNames("id, , department", ",")).toEqual([
      "id",
      "Column 2",
      "department",
    ]);
  });
});
