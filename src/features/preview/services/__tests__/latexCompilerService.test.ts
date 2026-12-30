import { describe, it, expect } from "vitest";
import katex from "katex";
import { compileLatexDocument, compileLatexToHtml } from "../latexCompilerService";

describe("latexCompilerService", () => {
  it("extracts nested metadata including \\LaTeX{} without truncation and respects locale for \\today", () => {
    const tex = `
% \\title{Commented Out Title}
\\title{Scripta \\LaTeX{} Sample}
\\author{Jane \\textbf{Doe}}
\\date{\\today}
\\begin{document}
\\maketitle
This is a sample \\LaTeX{} document.
\\end{document}
`;
    const result = compileLatexToHtml(tex, { locale: "en-US", katex });
    expect(result.title).not.toContain("Commented");
    expect(result.title).toContain("Scripta");
    expect(result.title).toContain("Sample");
    expect(result.titleHtml).toContain("latex-logo");
    expect(result.titleHtml).not.toContain("\\LaTeX");
    expect(result.authorHtml).toContain("<strong>Doe</strong>");
    expect(result.date).toBe(
      new Date().toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
      }),
    );
    expect(result.html).toContain("latex-logo");
    expect(result.html).not.toContain("\\LaTeX");
  });

  it("compiles numbered sections, numbered equations, align/multline, and cross-references", async () => {
    const tex = `
\\begin{document}
\\section{Introduction}\\label{sec:intro}
See Section \\ref{sec:intro} and Eq. \\eqref{eq:euler}, with cost \\$5 to \\$10 and $x < y$.

\\begin{equation}\\label{eq:euler}
e^{i\\pi} + 1 = 0
\\end{equation}

\\begin{align*}
a &= b + c \\\\
d &= e + f
\\end{align*}

\\begin{multline}
x + y + z \\\\
= w
\\end{multline}

\\subsection{Details}
\\section*{Appendix}
\\end{document}
`;
    const result = await compileLatexDocument(tex);
    expect(result.hasErrors).toBe(false);
    expect(result.headings.map((h) => [h.number, h.text])).toEqual([
      ["1", "Introduction"],
      ["1.1", "Details"],
      [undefined, "Appendix"],
    ]);
    expect(result.html).toContain('id="eq-1"');
    expect(result.html).toContain("(1)");
    expect(result.html).toContain('href="#eq-1"');
    expect(result.html).toContain('href="#introduction"');
    expect(result.html).toContain("$5 to $10");
    expect(result.html).toContain("katex");
  });

  it("recursively compiles inline formatting inside lists, tables with alignment, theorems, footnotes, and verbatim", () => {
    const tex = `
\\begin{document}
\\begin{itemize}
\\item \\textbf{Bold} and \\textit{nested \\underline{item}}
\\item[Note] Custom label item
\\end{itemize}

\\begin{tabular}{|l|c|r|}
\\toprule
Key & Mid & Val \\\\
\\midrule
\\textbf{A} & center & 1 \\\\
\\bottomrule
\\end{tabular}

\\begin{theorem}\\label{thm:one}
Every prime $p > 2$ is odd.
\\end{theorem}
\\begin{proof}
Trivial.\\footnote{Follows from parity.}
\\end{proof}

\\begin{verbatim}
\\textbf{not bold} <tag>
\\end{verbatim}
\\end{document}
`;
    const result = compileLatexToHtml(tex, { katex });
    expect(result.hasErrors).toBe(false);
    expect(result.html).toContain("<strong>Bold</strong>");
    expect(result.html).toContain("<u>item</u>");
    expect(result.html).toContain("Custom label item");
    expect(result.html).toContain("text-align:center");
    expect(result.html).toContain("text-align:right");
    expect(result.html).toContain("<strong>A</strong>");
    expect(result.html).toContain("Theorem 1.");
    expect(result.html).toContain("Proof.");
    expect(result.html).toContain("Follows from parity.");
    expect(result.html).toContain("\\textbf{not bold}");
    expect(result.html).toContain("&lt;tag&gt;");
  });

  it("reports real KaTeX syntax diagnostics with 1-based line numbers", () => {
    const tex = [
      "\\begin{document}",
      "Intro line",
      "Broken math $\\frac{1$ here",
      "\\end{document}",
    ].join("\n");

    const result = compileLatexToHtml(tex, { katex });
    expect(result.hasErrors).toBe(true);
    expect(result.diagnostics.length).toBeGreaterThan(0);
    expect(result.diagnostics[0].line).toBe(3);
  });

  it("supports \\newcommand macros in both text and KaTeX math", () => {
    const tex = `
\\newcommand{\\proj}{Scripta}
\\newcommand{\\R}{\\mathbb{R}}
\\begin{document}
Hello \\proj{} with $x \\in \\R$.
\\end{document}
`;
    const result = compileLatexToHtml(tex, { katex });
    expect(result.hasErrors).toBe(false);
    expect(result.html).toContain("Hello Scripta");
    expect(result.html).toContain("katex");
  });

  it("sanitizes unsafe raw HTML and javascript: links", () => {
    const tex = `\\begin{document}<script>alert("xss")</script>\\href{javascript:alert(1)}{Bad} Safe text\\end{document}`;
    const result = compileLatexToHtml(tex, { katex });
    expect(result.html).not.toContain("<script");
    expect(result.html).not.toContain("javascript:");
    expect(result.html).toContain("Bad");
    expect(result.html).toContain("Safe text");
  });

  it("emits strictly accurate and monotonically increasing data-source-line anchors", () => {
    const tex = [
      "\\documentclass{article}",
      "\\begin{document}",
      "\\begin{abstract}",
      "A very long abstract line that used to shift all subsequent offsets.",
      "Another abstract line for good measure.",
      "\\end{abstract}",
      "",
      "\\section{First}",
      "Paragraph one.",
      "",
      "\\begin{itemize}",
      "\\item Item A",
      "\\item Item B",
      "\\end{itemize}",
      "",
      "\\section{Second}",
      "Paragraph two.",
      "\\end{document}",
    ].join("\n");

    const result = compileLatexToHtml(tex, { katex });
    const lines = Array.from(
      result.html.matchAll(/data-source-line="(\d+)"/g),
      (m) => Number(m[1]),
    );
    expect(lines).toEqual([3, 8, 9, 11, 12, 13, 16, 17]);
    expect(result.headings[0].line).toBe(8);
    expect(result.headings[1].line).toBe(16);
  });
});
