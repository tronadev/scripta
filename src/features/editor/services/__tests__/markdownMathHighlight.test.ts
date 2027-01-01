import { describe, it, expect } from "vitest";
import { findMarkdownMathSpans } from "../markdownMathHighlight";

describe("findMarkdownMathSpans", () => {
  it("detects inline and multi-line display math spans", () => {
    const md = [
      "Inline $E = mc^2$ here.",
      "",
      "$$",
      "\\sum_{i=1}^{n} i = \\frac{n(n+1)}{2}",
      "$$",
    ].join("\n");

    const spans = findMarkdownMathSpans(md);
    expect(spans).toHaveLength(2);
    expect(md.slice(spans[0].from, spans[0].to)).toBe("$E = mc^2$");
    expect(spans[0].delimLen).toBe(1);
    expect(md.slice(spans[1].from, spans[1].to)).toBe(
      "$$\n\\sum_{i=1}^{n} i = \\frac{n(n+1)}{2}\n$$",
    );
    expect(spans[1].delimLen).toBe(2);
  });

  it("skips fenced code blocks, inline code spans, and currency values", () => {
    const md = [
      "Price is $5 and $10 today.",
      "Inline code `$a + b$` should stay plain.",
      "```bash",
      "echo $HOME",
      "$$",
      "x = 1",
      "$$",
      "```",
    ].join("\n");

    expect(findMarkdownMathSpans(md)).toEqual([]);
  });
});
