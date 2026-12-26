import { describe, it, expect } from "vitest";
import { compileLatexToHtml } from "../latexCompilerService";

describe("latexCompilerService", () => {
  it("extracts metadata and respects the provided locale for \\today", () => {
    const tex = `
\\title{Sample Paper}
\\author{Jane Doe}
\\date{\\today}
\\begin{document}
Hello world.
\\end{document}
`;
    const result = compileLatexToHtml(tex, "en-US");
    expect(result.title).toBe("Sample Paper");
    expect(result.author).toBe("Jane Doe");
    expect(result.date).toBe(
      new Date().toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
      }),
    );
    expect(result.html).toContain("Hello world.");
  });

  it("compiles sections, formatting, lists, tables, and KaTeX math", () => {
    const tex = `
\\begin{document}
\\section{Intro}
This is \\textbf{bold} and \\textit{italic} with $E = mc^2$.

\\begin{itemize}
\\item First item
\\item Second item
\\end{itemize}

\\begin{tabular}{|l|r|}
\\hline
Key & Val \\\\
\\hline
A & 1 \\\\
\\end{tabular}
\\end{document}
`;
    const result = compileLatexToHtml(tex);
    expect(result.hasErrors).toBe(false);
    expect(result.html).toContain("<h1");
    expect(result.html).toContain("<strong>bold</strong>");
    expect(result.html).toContain("<em>italic</em>");
    expect(result.html).toContain("katex");
    expect(result.html).toContain("<ul");
    expect(result.html).toContain("First item");
    expect(result.html).toContain("<table");
    expect(result.html).toContain("Val");
  });

  it("sanitizes unsafe raw HTML tags", () => {
    const tex = `\\begin{document}<script>alert("xss")</script>Safe text\\end{document}`;
    const result = compileLatexToHtml(tex);
    expect(result.html).not.toContain("<script");
    expect(result.html).toContain("Safe text");
  });
});
