import type {
  SupportedLanguage,
  TabGroupColor,
} from "../types/file.types";
import type { SampleLanguage } from "../constants/languages";
import {
  buildDetachedHtmlDocument,
  getCssTemplateById,
} from "../../features/preview/services/cssPreviewTemplates";

export interface SampleCompanionDocument {
  filename: string;
  content: string;
  language: SupportedLanguage;
}

export interface SampleDocument {
  filename: string;
  content: string;
  /** Optional TabGroup metadata created automatically when opening this sample. */
  group?: {
    name: string;
    color: TabGroupColor;
    companions: SampleCompanionDocument[];
  };
}

export const SAMPLE_DOCUMENTS: Record<SampleLanguage, SampleDocument> = {
  markdown: {
    filename: "sample.md",
    content: `# Scripta Markdown Sample

Welcome to **Markdown** with live preview, GFM tables, math, and Mermaid diagrams.

## Features
- [x] Headings, lists, and blockquotes
- [x] GitHub Flavored Markdown tables
- [ ] Export to HTML or PDF

> Tip: Toggle Split View to edit and preview side by side.

## Code & Math

\`\`\`ts
export function greet(name: string): string {
  return \`Hello, \${name}!\`;
}
\`\`\`

Inline math $E = mc^2$ and block equation:

$$
\\sum_{i=1}^{n} i = \\frac{n(n+1)}{2}
$$

## Table

| Language | Preview Support | Extension |
| --- | --- | --- |
| Markdown | Rich HTML + KaTeX | \`.md\` |
| Mermaid | SVG Diagram | \`.mmd\` |
| LaTeX | TeX Typesetting | \`.tex\` |
`,
  },

  csv: {
    filename: "sample.csv",
    content: `id,name,role,department,score,active
1,Alice Nguyen,Staff Engineer,Platform,96.5,true
2,Bao Tran,Product Designer,Design,91.0,true
3,Charlie Kim,Data Scientist,Analytics,88.4,true
4,Diana Patel,QA Lead,Quality,94.2,false
5,Ethan Pham,DevOps Engineer,Infrastructure,90.8,true
6,Fiona Chen,Frontend Engineer,Web,95.1,true
`,
  },

  html: {
    filename: "sample.html",
    content: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Scripta HTML Sample</title>
  <style>
    body {
      font-family: system-ui, -apple-system, sans-serif;
      max-width: 640px;
      margin: 2rem auto;
      padding: 1.5rem;
      line-height: 1.6;
      color: #1f2937;
      background: #f9fafb;
    }
    .card {
      background: #ffffff;
      border: 1px solid #e5e7eb;
      border-radius: 12px;
      padding: 1.5rem;
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);
    }
    .badge {
      display: inline-block;
      padding: 0.2rem 0.6rem;
      border-radius: 999px;
      background: #d1fae5;
      color: #065f46;
      font-size: 0.75rem;
      font-weight: 600;
    }
  </style>
</head>
<body>
  <main class="card">
    <span class="badge">Live Preview</span>
    <h1>Hello from Scripta</h1>
    <p>Edit this HTML document to see live changes in the preview pane.</p>
    <button onclick="document.getElementById('out').textContent = 'Clicked at ' + new Date().toLocaleTimeString()">
      Test Interaction
    </button>
    <p id="out"></p>
  </main>
</body>
</html>
`,
  },

  javascript: {
    filename: "sample.js",
    content: `// Scripta JavaScript Sample

/**
 * Computes basic summary statistics for a numeric array.
 * @param {number[]} values
 */
function summarize(values) {
  if (values.length === 0) {
    return { count: 0, sum: 0, average: 0, min: null, max: null };
  }

  const sum = values.reduce((acc, n) => acc + n, 0);
  return {
    count: values.length,
    sum,
    average: Number((sum / values.length).toFixed(2)),
    min: Math.min(...values),
    max: Math.max(...values),
  };
}

const scores = [88, 92, 79, 95, 84, 91];
console.log("Summary:", summarize(scores));
`,
  },

  typescript: {
    filename: "sample.ts",
    content: `// Scripta TypeScript Sample

export interface TaskItem {
  id: string;
  title: string;
  priority: "low" | "medium" | "high";
  completed: boolean;
}

export function groupByPriority(
  tasks: readonly TaskItem[],
): Record<TaskItem["priority"], TaskItem[]> {
  return tasks.reduce<Record<TaskItem["priority"], TaskItem[]>>(
    (groups, task) => {
      groups[task.priority].push(task);
      return groups;
    },
    { low: [], medium: [], high: [] },
  );
}

const sampleTasks: TaskItem[] = [
  { id: "1", title: "Review PR #42", priority: "high", completed: false },
  { id: "2", title: "Update docs", priority: "low", completed: true },
  { id: "3", title: "Refactor parser", priority: "medium", completed: false },
];

console.log(groupByPriority(sampleTasks));
`,
  },

  css: {
    filename: "sample.css",
    content: `/* Scripta CSS Sample — Card & Media Layout */

:root {
  --card-bg: #1e293b;
  --card-border: rgba(148, 163, 184, 0.25);
  --card-ink: #f8fafc;
  --card-muted: #94a3b8;
  --accent: #10b981;
  --accent-soft: hsla(160, 84%, 39%, 0.16);
}

.card {
  width: min(360px, 100%);
  display: grid;
  gap: 1rem;
  padding: 1.5rem;
  border-radius: 1rem;
  background-color: var(--card-bg);
  border: 1px solid var(--card-border);
  color: var(--card-ink);
  box-shadow: 0 18px 40px rgba(2, 6, 23, 0.45);
}

.card-header {
  display: grid;
  gap: 0.5rem;
}

.card-header h3 {
  margin: 0;
  font-size: 1.25rem;
  font-weight: 700;
  letter-spacing: -0.01em;
}

.tag {
  justify-self: start;
  padding: 0.2rem 0.65rem;
  border-radius: 999px;
  background-color: var(--accent-soft);
  color: #34d399;
  font-size: 0.72rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.06em;
}

.card-body p {
  margin: 0 0 0.75rem;
  color: var(--card-muted);
  line-height: 1.6;
  font-size: 0.92rem;
}

.meta {
  display: flex;
  gap: 0.75rem;
  font-size: 0.8rem;
  color: #cbd5e1;
}

.card-footer {
  display: flex;
}

.btn {
  padding: 0.55rem 1.1rem;
  border: none;
  border-radius: 0.6rem;
  background-color: var(--accent);
  color: #052e16;
  font-weight: 600;
  font-size: 0.88rem;
  cursor: pointer;
  transition: transform 0.15s ease, background-color 0.15s ease;
}

.btn:hover {
  background-color: hsl(160, 72%, 46%);
  transform: translateY(-1px);
}
`,
    group: {
      name: "CSS Sample",
      color: "emerald",
      companions: [
        {
          filename: "target.html",
          language: "html",
          content: buildDetachedHtmlDocument(
            getCssTemplateById("card").html,
            "sample.css",
          ),
        },
      ],
    },
  },

  json: {
    filename: "sample.json",
    content: `{
  "name": "scripta-sample-config",
  "version": "1.0.0",
  "editor": {
    "tabSize": 2,
    "wordWrap": true,
    "minimap": false
  },
  "languages": [
    "markdown",
    "typescript",
    "python",
    "latex",
    "mermaid"
  ],
  "metadata": {
    "author": "Scripta",
    "license": "MIT"
  }
}
`,
  },

  python: {
    filename: "sample.py",
    content: `# Scripta Python Sample
from dataclasses import dataclass


@dataclass
class Point:
    x: float
    y: float

    def distance_to_origin(self) -> float:
        return (self.x ** 2 + self.y ** 2) ** 0.5


def fibonacci(n: int) -> list[int]:
    seq: list[int] = []
    a, b = 0, 1
    for _ in range(n):
        seq.append(a)
        a, b = b, a + b
    return seq


if __name__ == "__main__":
    p = Point(3.0, 4.0)
    print(f"Distance: {p.distance_to_origin():.2f}")
    print("Fibonacci(8):", fibonacci(8))
`,
  },

  svg: {
    filename: "sample.svg",
    content: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180" width="320" height="180">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0f172a" />
      <stop offset="100%" stop-color="#1e293b" />
    </linearGradient>
    <linearGradient id="accent" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#10b981" />
      <stop offset="100%" stop-color="#38bdf8" />
    </linearGradient>
  </defs>

  <rect width="320" height="180" rx="16" fill="url(#bg)" />
  <circle cx="80" cy="90" r="36" fill="none" stroke="url(#accent)" stroke-width="6" />
  <path d="M64 90 L76 102 L98 78" fill="none" stroke="#10b981" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" />
  <text x="136" y="84" fill="#f8fafc" font-family="system-ui, sans-serif" font-size="20" font-weight="700">
    Scripta SVG
  </text>
  <text x="136" y="108" fill="#94a3b8" font-family="system-ui, sans-serif" font-size="12">
    Scalable Vector Preview
  </text>
</svg>
`,
  },

  mermaid: {
    filename: "sample.mmd",
    content: `flowchart LR
    A[Open File or Sample] --> B{Detect Language}
    B -->|Markdown| C[Live HTML + KaTeX]
    B -->|Mermaid| D[SVG Diagram]
    B -->|Python| E[Pyodide Runner]
    B -->|LaTeX| F[TeX Preview]
    C --> G[Export / Save]
    D --> G
    E --> G
    F --> G
`,
  },

  latex: {
    filename: "sample.tex",
    content: `% Scripta comprehensive LaTeX sample document
\\documentclass{article}
\\usepackage{amsmath, amssymb, booktabs, hyperref}

\\newcommand{\\proj}{Scripta}

\\title{Understanding \\LaTeX{}: History, Applications, and Formatting}
\\author{\\proj{} Workbench}
\\date{\\today}

\\begin{document}
\\maketitle

\\begin{abstract}
\\LaTeX{} is a high-quality document preparation and typesetting system built on top of Donald Knuth's \\TeX{} engine. This sample introduces what \\LaTeX{} is, traces its history, surveys its real-world applications, and demonstrates core text, table, and mathematical formatting features supported in \\proj{}.
\\end{abstract}

\\tableofcontents

\\section{What Is \\LaTeX{}?}\\label{sec:what}
\\LaTeX{} (pronounced \`\`lay-tech'' or \`\`lah-tech'') is a \\textbf{markup-based typesetting system} rather than a traditional WYSIWYG word processor.\\footnote{WYSIWYG stands for \`\`What You See Is What You Get'', such as Microsoft Word or Google Docs.} Authors describe the logical structure of a document---sections, equations, lists, captions, and cross-references---while the engine handles typography, spacing, numbering, and page layout automatically.

\\begin{quote}
\`\`Let us encourage the user to think about the structure and meaning of the document, leaving the visual craftsmanship to \\TeX{}.''
\\end{quote}

Because source files are plain text (\\texttt{.tex}), they integrate effortlessly with version control systems like Git, support reproducible builds, and maintain crisp consistency across documents ranging from one-page notes to 500-page books.

\\section{History and Evolution}\\label{sec:history}
The story of \\LaTeX{} spans nearly five decades of open academic software engineering:

\\begin{enumerate}
  \\item \\textbf{1978 --- The Birth of \\TeX{}:} Donald E. Knuth created \\TeX{} at Stanford University because he was dissatisfied with the declining typographic quality of the second edition of \\emph{The Art of Computer Programming}.
  \\item \\textbf{1984 --- Leslie Lamport Creates \\LaTeX{}:} Raw \\TeX{} is powerful yet low-level. Leslie Lamport introduced \\LaTeX{} (\`\`Lamport \\TeX{}'') as a macro package offering high-level semantic commands such as \\texttt{\\textbackslash section}, \\texttt{\\textbackslash begin\\{equation\\}}, and \\texttt{\\textbackslash cite}.
  \\item \\textbf{1994 --- \\LaTeX{}2e and CTAN:} The \\LaTeX{} Project Team unified fragmented dialects into \\LaTeX{}2e and institutionalized package distribution through the Comprehensive \\TeX{} Archive Network (CTAN).
  \\item \\textbf{Modern Era --- Web \\& Instant Preview:} Cloud editors, Unicode engines (Xe\\TeX{}, Lua\\TeX{}), and fast browser math renderers like KaTeX allow instant previews directly inside modern workbenches such as \\proj{}.
\\end{enumerate}

\\subsection{Key Milestones at a Glance}
Table~\\ref{tab:milestones} summarizes the major eras in \\LaTeX{}'s development.

\\begin{table}
  \\centering
  \\begin{tabular}{c l l}
    \\toprule
    Year & Milestone & Primary Contributor / Ecosystem \\\\
    \\midrule
    1978 & \\TeX{} typesetting engine & Donald E. Knuth \\\\
    1984 & \\LaTeX{} macro system & Leslie Lamport \\\\
    1994 & \\LaTeX{}2e standard release & The \\LaTeX{} Project Team \\\\
    2010+ & Xe\\TeX{}, Lua\\TeX{} \\& Web & Open-Source Community \\\\
    \\bottomrule
  \\end{tabular}
  \\caption{Historical milestones of \\TeX{} and \\LaTeX{}.}
  \\label{tab:milestones}
\\end{table}

\\section{Real-World Applications}\\label{sec:apps}
\\LaTeX{} remains the de facto standard across disciplines where precision, notation, and long-term durability matter:

\\begin{itemize}
  \\item \\textbf{Scientific Research:} Peer-reviewed papers in mathematics, physics, computer science, economics, and engineering (IEEE, ACM, Springer, arXiv).
  \\item \\textbf{Theses \\& Books:} Automated tables of contents, figure/table lists, cross-references, and multi-chapter numbering.
  \\item \\textbf{Technical Specifications:} Software manuals, algorithm proofs, and API documentation requiring clean math and verbatim code.
  \\item \\textbf{Presentations \\& CVs:} Structured slide decks and minimalist, pixel-sharp resumes.
\\end{itemize}

\\section{Text Formatting and Structure}\\label{sec:format}
\\subsection{Inline Typography}
\\LaTeX{} provides semantic and visual inline styles that can be nested freely: \\textbf{bold text}, \\textit{italic text}, \\emph{emphasized text}, \\underline{underlined text}, \\texttt{monospace code}, \\textsc{Small Caps}, and \\textbf{bold with \\textit{nested italics}}.

Standard typographic punctuation is converted automatically: en-dashes (1978--1984), em-dashes (content---not layout), smart quotes (\`\`like this''), and ellipses\\dots{} Special reserved characters are escaped cleanly: 100\\%, R\\&D, \\$9.99, snake\\_case, issue \\#42, and braces \\{a, b\\}.

Learn more from \\href{https://www.latex-project.org}{The \\LaTeX{} Project}.

\\subsection{Nested Lists and Verbatim Blocks}
\\begin{itemize}
  \\item First-level item with inline check: $x < y$.
    \\begin{itemize}
      \\item Nested item inside a sub-list.
      \\item Another nested item with \\texttt{inline code}.
    \\end{itemize}
  \\item[Tip] Use \\texttt{Ctrl+B} (bold), \\texttt{Ctrl+I} (italic), or \\texttt{Ctrl+Shift+E} (math) inside the \\proj{} editor.
\\end{itemize}

\\begin{verbatim}
\\section{Example}
E = mc^2  % Rendered literally inside verbatim
<script>not executed</script>
\\end{verbatim}

\\section{Mathematical Typesetting}\\label{sec:math}
Mathematical clarity is where \\LaTeX{} truly shines. Simple inline expressions like the Pythagorean theorem $a^2 + b^2 = c^2$ blend naturally with prose, while numbered display equations such as~\\eqref{eq:euler} can be referenced anywhere in the document.

\\begin{equation}\\label{eq:euler}
e^{i\\pi} + 1 = 0
\\end{equation}

Unnumbered display equations use bracket delimiters, such as the Gaussian integral:
\\[
\\int_{-\\infty}^{\\infty} e^{-x^2}\\,dx = \\sqrt{\\pi}
\\]

\\subsection{Multi-Line Alignment}
Use \\texttt{align*} to align related derivations along the equals sign:
\\begin{align*}
(a + b)^2 &= a^2 + 2ab + b^2 \\\\
\\sum_{k=1}^{n} k &= \\frac{n(n+1)}{2}
\\end{align*}

\\subsection{Theorems and Proofs}
\\begin{theorem}\\label{thm:primes}
There are infinitely many prime numbers.
\\end{theorem}

\\begin{proof}
Suppose for contradiction that $p_1, p_2, \\dots, p_n$ is a finite list of all primes. Consider the integer
\\[
N = p_1 p_2 \\cdots p_n + 1.
\\]
Then $N > 1$ is not divisible by any $p_i$, so its prime factor must lie outside the list---a contradiction.
\\end{proof}

\\section*{Conclusion}
By separating meaning from visual formatting (see Section~\\ref{sec:what}) and combining decades of typographic wisdom (Table~\\ref{tab:milestones}), \\LaTeX{} remains unmatched for technical and academic writing. Experiment with \\textbf{Outline}, \\textbf{2-Way Sync}, \\textbf{Export HTML}, and the \\textbf{Options} menu in the preview header above!

\\end{document}
`,
  },

  plaintext: {
    filename: "sample.txt",
    content: `Scripta Plain Text Sample
=========================

Use plain text files for quick notes, logs, checklists, or scratchpad drafts.

Today's Checklist:
- [ ] Capture meeting notes
- [ ] Draft project outline
- [ ] Review action items
`,
  },

  xml: {
    filename: "sample.xml",
    content: `<?xml version="1.0" encoding="UTF-8"?>
<catalog>
  <book id="bk101">
    <author>Gambardella, Matthew</author>
    <title>XML Developer's Guide</title>
    <genre>Computer</genre>
    <price>44.95</price>
  </book>
</catalog>
`,
  },

  yaml: {
    filename: "sample.yaml",
    content: `# Scripta YAML Sample
name: scripta-app
version: 1.0.0
settings:
  theme: dark
  tabSize: 2
  wordWrap: true
features:
  - markdown
  - mermaid
  - latex
`,
  },

  sql: {
    filename: "sample.sql",
    content: `-- Scripta SQL Sample
SELECT
  id,
  name,
  department,
  score
FROM employees
WHERE active = TRUE
  AND score >= 90
ORDER BY score DESC;
`,
  },
};
