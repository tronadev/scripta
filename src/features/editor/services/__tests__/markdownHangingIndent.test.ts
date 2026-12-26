import { describe, expect, it } from "vitest";
import { getMarkdownListHangingIndent } from "../markdownHangingIndent";

describe("getMarkdownListHangingIndent", () => {
  it("returns 0 for non-list lines", () => {
    expect(getMarkdownListHangingIndent("# Heading")).toBe(0);
    expect(getMarkdownListHangingIndent("Regular paragraph text")).toBe(0);
    expect(getMarkdownListHangingIndent("-no-space")).toBe(0);
  });

  it("computes hanging indent for unordered, ordered, and nested lists", () => {
    expect(getMarkdownListHangingIndent("- item")).toBe(2);
    expect(getMarkdownListHangingIndent("  - nested item")).toBe(4);
    expect(getMarkdownListHangingIndent("10. tenth item")).toBe(4);
    expect(getMarkdownListHangingIndent("- [x] completed task")).toBe(6);
  });

  it("clamps extremely deep indentation to 24ch", () => {
    const deepLine = `${" ".repeat(30)}- deeply nested`;
    expect(getMarkdownListHangingIndent(deepLine)).toBe(24);
  });
});
