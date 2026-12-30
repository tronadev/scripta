import { describe, it, expect } from "vitest";
import {
  computeLineOffsets,
  expandTextMacros,
  extractMacroDefinitions,
  findMatchingEnvEnd,
  offsetToLine,
  readBalancedGroup,
  splitTopLevel,
  stripLatexComments,
} from "../latex/latexScanner";

describe("latexScanner", () => {
  it("strips line comments while preserving escaped \\% and exact line counts", () => {
    const src = [
      "\\title{Real} % comment",
      "% \\title{Ignored}",
      "50\\% done % trailing",
    ].join("\n");

    const stripped = stripLatexComments(src);
    const lines = stripped.split("\n");
    expect(lines).toHaveLength(3);
    expect(lines[0]).toBe("\\title{Real} ");
    expect(lines[1]).toBe("");
    expect(lines[2]).toBe("50\\% done ");
  });

  it("reads nested balanced brace groups including escaped braces", () => {
    const src = "\\title{Scripta \\LaTeX{} \\{Sample\\}} rest";
    const group = readBalancedGroup(src, 6, "{", "}");
    expect(group?.content).toBe("Scripta \\LaTeX{} \\{Sample\\}");
    expect(src.slice(group?.endIndex)).toBe(" rest");
  });

  it("extracts and expands 0-arg and parameterized \\newcommand macros", () => {
    const preamble = [
      "\\newcommand{\\app}{Scripta}",
      "\\newcommand{\\pair}[2]{(#1, #2)}",
      "\\renewcommand{\\R}{\\mathbb{R}}",
    ].join("\n");

    const extracted = extractMacroDefinitions(preamble);
    expect(extracted.katexMacros["\\R"]).toBe("\\mathbb{R}");
    expect(
      expandTextMacros("Welcome to \\app{} with \\pair{a}{b}", extracted.definitions),
    ).toBe("Welcome to Scripta with (a, b)");
  });

  it("splits top-level delimiters without cutting nested braces or environments", () => {
    const row = "A & \\textbf{x & y} & \\begin{pmatrix}1 & 2\\\\3 & 4\\end{pmatrix}";
    const cells = splitTopLevel(row, "&");
    expect(cells).toHaveLength(3);
    expect(cells[1].trim()).toBe("\\textbf{x & y}");
  });

  it("finds matching nested \\end{env}", () => {
    const src = "outer \\begin{itemize}\\item inner\\end{itemize} end\\end{itemize} after";
    const match = findMatchingEnvEnd(src, 0, "itemize");
    expect(match).not.toBeNull();
    expect(src.slice(match!.endIndex)).toBe(" after");
  });

  it("maps character offsets to 1-based line numbers", () => {
    const src = "line1\nline2\nline3";
    const offsets = computeLineOffsets(src);
    expect(offsetToLine(offsets, 0)).toBe(1);
    expect(offsetToLine(offsets, 6)).toBe(2);
    expect(offsetToLine(offsets, 12)).toBe(3);
  });
});
