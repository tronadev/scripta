import type { SampleLanguage } from "../../constants/languages";
import type { SampleDocument } from "./types";

export const DOCUMENT_SAMPLES = {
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

## Project Structure

\`\`\`tree
scripta-app/
├── src/
│   ├── app/              # App shell & layouts
│   ├── core/             # Types, constants & storage
│   └── features/
│       ├── editor/       // CodeMirror 6 integration
│       └── preview/      // Live document renderers
├── package.json
└── README.md
\`\`\`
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
    content: `============================================================
THE STORY OF PLAIN TEXT & EDITING IN SCRIPTA
============================================================

Plain text is the quiet backbone of computing. No hidden styles, no
proprietary wrappers, no version lock-in—just readable characters that
stay legible across decades, devices, and operating systems.

------------------------------------------------------------
1. A BRIEF STORY OF PLAIN TEXT
------------------------------------------------------------

Before screens existed, instructions and stories were punched into paper
cards and fed into mechanical machines. When teletypewriters (TTYs)
connected humans directly to early computers, text needed a shared
language so every machine could agree on what a byte meant.

  1880s–1950s  Punched cards & teleprinters turn letters into patterns.
  1963         ASCII standardizes 128 characters for English text and
               control signals (including line feed and carriage return).
  1970s–1980s  Regional code pages (such as Windows-1252 and Shift_JIS)
               extend ASCII to 256 slots—but often clash across borders.
  1991–1992    Unicode arrives, and Ken Thompson & Rob Pike design UTF-8
               to encode every writing system while staying compatible
               with classic ASCII.

That lineage is why a simple .txt file written today can still be opened
with almost any tool fifty years from now.

------------------------------------------------------------
2. FROM TELETYPES TO SCRIPTA: EVOLUTION OF TEXT EDITORS
------------------------------------------------------------

As computers gained keyboards and glass terminals, text editors evolved
alongside them:

  * Line Editors (1969 — ed)
    Built for paper teletypes that printed one line at a time. Writers
    edited blind by issuing terse commands to list, replace, or delete
    numbered lines.

  * Full-Screen & Modal Editors (1976 — vi, Emacs)
    CRT monitors finally let people see an entire page at once. vi
    introduced fast keyboard navigation through modes, while Emacs
    turned the editor into an endlessly extensible environment.

  * Desktop Workbenches (1983–2000s — Notepad, BBEdit, Notepad++)
    Graphical interfaces brought familiar menus, drag-and-drop tabs,
    find-and-replace dialogs, syntax highlighting, and encoding tools.

  * Modern & Local-First Web Editors (2010s–Today — VS Code, Scripta)
    Editors became lightweight, fast, and cloud-optional. Scripta runs
    directly in your browser with CodeMirror 6, keeping your drafts
    safe locally via IndexedDB and optional linked files on disk.

------------------------------------------------------------
3. HOW TO WRITE & ORGANIZE TEXT IN SCRIPTA
------------------------------------------------------------

Scripta gives you a calm split view: edit on the left, read cleanly on
the right.

Editing & Navigation
  - Find & Replace          Ctrl+F
  - Go to Line / Offset     Ctrl+G
  - Toggle Line Bookmark    Ctrl+F2
  - Duplicate Current Line  Alt+D
  - Move Line Up / Down     Alt+Up / Alt+Down
  - Join Lines              Alt+J
  - Delete Current Line     Alt+Shift+L
  - Insert Date & Time      F5
  - Insert Character        Alt+I
  - Toggle Unicode Hex      Alt+X

File & Tab Info
  - New File                Alt+N
  - Open / Save             Ctrl+O / Ctrl+S
  - Tab Information         Alt+Shift+I
  - Workspace Information   Alt+Shift+W

Reading in the Preview Panel
  - Switch between Sans (comfortable prose) and Mono (aligned columns
    and ASCII timelines) using the font toggle in the preview header.
  - Click "#" to show or hide line numbers in the reading view.
  - Check live word and character counts right beside the controls.
  - Use Copy or Print whenever you want to share or archive a draft.

------------------------------------------------------------
4. SPECIAL CHARACTERS, SYMBOLS & EMOJI
------------------------------------------------------------

Because Scripta defaults to UTF-8, a plain .txt file is not limited
to A–Z. You can mix typography, math, symbols, and emoji freely:

  Typography   “Smart quotes”  ‘single’  — em dash  – en dash  …
  Arrows       →  ←  ↑  ↓  ↔  ⇒  ⇐
  Math         ±  ≠  ≈  ≤  ≥  ×  ÷  ∞  π  ∑
  Currency     $  €  £  ¥  ₫  ¢
  Markers      •  ▪  ◆  ✓  ✗  ★  ☆  §  ¶  ©  ®  ™
  Emoji        ✨  🚀  📝  🔍  💡  ⚠️  ✅  📌

Scripta includes two handy tools for working with Unicode:
  - Press Alt+I to open Insert Character and pick symbols quickly.
  - Place your cursor after a symbol or code point and press Alt+X
    to toggle Unicode Hex (for example: "→" <-> "2192", "★" <-> "2605").

Note: Always save files containing emoji or international text as
UTF-8 (or UTF-16). Legacy encodings like ANSI (Windows-1252) cannot
represent those characters and will warn you before replacing them
with "?".

------------------------------------------------------------
5. QUICK TIPS FOR BETTER PLAIN TEXT
------------------------------------------------------------

  1. Keep structure visual: use blank lines, short paragraphs, and
     consistent dashes or indentation for hierarchy.
  2. Clean up messy pastes from Edit > Line Operations / Blank Operations:
     Sort Lines, Trim Trailing Space, Remove Empty Lines, or Remove
     Duplicate Lines.
  3. Match case in seconds with Edit > Convert Case (UPPERCASE,
     lowercase, Title Case, Proper Case, or iNVERT cASE).
  4. Check Encoding in the Status Bar or Encoding menu if a legacy file
     looks garbled—you can reopen it with Windows-1252, UTF-16, or
     convert it safely to UTF-8.
  5. Switch line endings between Unix (LF) and Windows (CRLF) whenever
     sharing scripts or logs across platforms.
  6. Keep long notes navigable by dropping bookmarks (Ctrl+F2) on key
     sections, then jumping between them as you write.

------------------------------------------------------------
TRY IT YOURSELF
------------------------------------------------------------

[ ] Toggle Mono vs. Sans in the Preview Panel to compare the timeline.
[ ] Turn on "#" in the Preview Panel to read with line numbers.
[ ] Press Alt+I to insert a special character or symbol.
[ ] Try Alt+X after "→" or "★" to inspect its Unicode hex code point.
[ ] Press F5 on a blank line below to stamp today's date and time.
[ ] Select a line and test Alt+D (duplicate) or Alt+Up / Alt+Down (move).
[ ] Save a copy to disk with Ctrl+S, or keep drafting locally in Scripta.
`,
  },
} satisfies Partial<Record<SampleLanguage, SampleDocument>>;
