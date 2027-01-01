/**
 * Default documentation and starter templates for Scripta.
 */

export const WELCOME_MD_CONTENT = `# Welcome to Scripta 🚀

A local-first hybrid text editor and live document viewer built for the modern web — combining CodeMirror 6 speed, live split-pane previews, offline PWA support, and a background automation scripting engine.

---

## 🌟 Key Capabilities

- ⚡ **Native File System Access**: Open, edit, and save files directly on your local disk with zero upload latency (with automatic cross-browser fallback).
- 🗂️ **Workspaces, Tabs & Sync**: Organize multi-tab workflows with drag-and-drop reordering, pinned tabs, **Workspace Vault Lock**, **IndexedDB** auto-save, and **Folder / Cloud Sync**.
- 🖥️ **Live Document Previews**:
  - **Markdown & GFM**: Tables, interactive task checkboxes, **GitHub Alerts**, **Outline** navigation, and **2-way line sync**.
  - **LaTeX & KaTeX Math**: Full \`.tex\` typesetting plus inline \`$...$\` and display \`$$...$$\` equations in Markdown.
  - **File Tree Blocks**: Interactive collapsible \`tree\` blocks with file-type icons, inline comments, and a **Raw** toggle.
  - **Mermaid Diagrams**: Flowcharts, sequence diagrams, state machines, ER diagrams, and Gantt charts.
  - **SVG, Images, HTML/CSS & JSON**: Live vector/media previews, web code rendering, and a collapsible JSON tree viewer.
- ✍️ **Editor & Insert Power Tools**: Dual-mode **Find & Replace** (Dialog & compact bar), **Line Bookmarks**, code folding, case/line operations, **Insert Character** (\`Alt + I\`), and **Insert Emoticon** (\`Alt + E\`).
- 🧰 **Background Scripting Engine**: Web Worker–powered transforms keep the UI smooth for Color Converter, Cipher, Delimiter Inserter, Line Filter, Case Converter, JSON Formatter, and custom scripts.
- 📱 **Adaptive & Offline-First PWA**: Responsive desktop workbench and mobile drawers/bottom sheets that work offline without server dependencies.
- 🔒 **Zero Telemetry & 100% Privacy**: All processing happens locally inside your browser.

---

## 🎨 Live Mermaid Diagram Demo

\`\`\`mermaid
graph TD
    A[User Launches Scripta] --> B{Open File or New Tab}
    B -->|Local Disk| C[Native File System Access API]
    B -->|New Tab| D[Local-First Workspace]
    C --> E[CodeMirror 6 Editor]
    D --> E
    E -->|Live Pipeline| F[Split-Pane Preview]
    F --> G[Markdown, KaTeX, Mermaid & Tree]
    E -->|Background Thread| H[Web Worker Scripts Engine]
    H -->|Pure Client Execution| I[Transformed Output Tab]
\`\`\`

---

## 📁 Interactive File Tree Demo

\`\`\`tree
my-project/
├── src/
│   ├── components/       # Reusable UI primitives
│   ├── services/         # Pure domain logic
│   └── index.ts          // Application entry point
├── package.json
└── README.md
\`\`\`

---

## ⌨️ Useful Keyboard Shortcuts

| Action | Shortcut |
| :--- | :--- |
| **New File** | \`Alt + N\` |
| **Open File** | \`Ctrl + O\` |
| **Save File** | \`Ctrl + S\` |
| **Save As** | \`Ctrl + Shift + S\` |
| **Close Tab** | \`Alt + W\` |
| **Find & Replace** | \`Ctrl + F\` |
| **Duplicate Line** | \`Alt + D\` |
| **Toggle Line Bookmark** | \`Ctrl + F2\` |
| **Insert Character** | \`Alt + I\` |
| **Insert Emoticon** | \`Alt + E\` |
| **Toggle Unicode Hex** | \`Alt + X\` |
| **Toggle Fullscreen** | \`F11\` |

---

## 📜 Legal & Privacy Documentation

- [Terms of Service](https://www.tronadev.com/apps/scripta/terms)
- [Privacy Policy](https://www.tronadev.com/apps/scripta/policy)

> [!TIP]
> Press **\`Ctrl + O\`** to open a file from your computer, drag & drop files anywhere onto the window, or open **Help → Sample Files** to explore full demos for Markdown, LaTeX, and Plain Text.
`;

export const SHOWCASE_MD_CONTENT = `# Scripta Markdown Guide & Showcase

Welcome to **Markdown** in **Scripta** — a live, local-first workbench for writing, reading, and publishing structured documents.

---

## 1. What Is a Markdown File?

A **Markdown file** (\`.md\` or \`.markdown\`) is a **plain-text document** formatted using lightweight, human-readable punctuation symbols such as \`#\`, \`*\`, \`-\`, \`>\`, and \`|\`.

Unlike proprietary binary word-processor formats, a Markdown file is:

- **Readable as raw text** in any editor, terminal, or code repository.
- **Portable across decades** with no vendor lock-in or hidden binary metadata.
- **Version-control friendly** — \`git diff\` shows clean, line-by-line changes.
- **Easy to convert** into HTML, PDF, slides, documentation sites, and ebooks.

> **Core philosophy (John Gruber, 2004):** *A Markdown-formatted document should be publishable as-is, as plain text, without looking like it’s been marked up with tags or formatting instructions.*

---

## 2. Complete Rendering Showcase

This section demonstrates **every rendering block** supported by Scripta’s Markdown engine (CommonMark + GitHub Flavored Markdown + Scripta extensions).

### 2.1 Headings & Hierarchy

Scripta supports all six heading levels (\`#\` through \`######\`) and automatically builds a clickable **Outline** panel from them:

#### Heading Level 4 (\`####\`)
##### Heading Level 5 (\`#####\`)
###### Heading Level 6 (\`######\`)

### 2.2 Inline Typography & Links

Combine inline styles naturally inside prose:

- **Bold text** (\`**bold**\`) and *italic text* (\`*italic*\`)
- ***Bold and italic together*** (\`***both***\`)
- ~~Strikethrough text~~ (\`~~deprecated~~\`)
- Inline code like \`const answer = 42;\`
- Direct links: [CommonMark Specification][commonmark] and [GitHub Flavored Markdown](https://github.github.com/gfm/)
- Escaped literal characters: \\*not italic\\*, \\# not a heading, \\$not math\\$

[commonmark]: https://spec.commonmark.org/ "Official CommonMark Spec"

### 2.3 Lists & Interactive Task Checkboxes

Unordered, ordered, nested, and **interactive task lists** (click checkboxes directly in the Preview Panel to update the source text):

- Standard bullet item
  - Nested sub-item
    - Third-level detail
1. First ordered step
2. Second ordered step
   1. Sub-step A
   2. Sub-step B

**Project Checklist:**
- [x] Plain-text readability & instant preview
- [x] GFM tables, strikethrough, and task lists
- [x] KaTeX math, Mermaid diagrams, and \`tree\` blocks
- [ ] Try clicking this checkbox in Preview!

### 2.4 Blockquotes & GitHub-Style Alerts

Standard and nested blockquotes:

> Simplicity is prerequisite for reliability.
>
> > — Edsger W. Dijkstra

Rich semantic callout blocks using GitHub alert syntax:

> [!NOTE]
> Useful context or background information that helps readers understand a concept.

> [!TIP]
> Toggle **Split View** and open **Outline** in the preview header to jump between sections effortlessly.

> [!IMPORTANT]
> Essential requirements or key details users should not miss before running a workflow.

> [!WARNING]
> Actions that may cause unexpected behavior or compatibility issues if overlooked.

> [!CAUTION]
> High-risk operations — always keep a backup or save to disk before making destructive edits.

### 2.5 Tables with Column Alignment

GFM tables support left (\`:---\`), center (\`:---:\`), and right (\`---:\`) alignment:

| Format | Primary Strength | Typical Extension | Era |
| :--- | :--- | :---: | ---: |
| **Plain Text** | Universal longevity | \`.txt\` | 1963 |
| **TeX / LaTeX** | Academic typesetting | \`.tex\` | 1978 / 1984 |
| **HTML** | Web document structure | \`.html\` | 1991 |
| **Markdown** | Fast human-first writing | \`.md\` | 2004 |
| **GFM** | Tables, tasks & alerts | \`.md\` | 2017 |

### 2.6 Syntax-Highlighted Code Blocks

Fenced code blocks include language detection, syntax highlighting, and a one-click **Copy** button:

\`\`\`ts
export interface DocumentStats {
  lines: number;
  words: number;
  hasMath: boolean;
}

export function analyzeMarkdown(source: string): DocumentStats {
  const words = source.trim() ? source.trim().split(/\\s+/).length : 0;
  return {
    lines: source.split(/\\r?\\n/).length,
    words,
    hasMath: source.includes("$"),
  };
}
\`\`\`

\`\`\`python
def fibonacci(n: int) -> list[int]:
    seq = [0, 1]
    for _ in range(max(0, n - 2)):
        seq.append(seq[-1] + seq[-2])
    return seq[:n]

print(fibonacci(8))  # [0, 1, 1, 2, 3, 5, 8, 13]
\`\`\`

\`\`\`json
{
  "editor": "Scripta",
  "engine": "CodeMirror 6",
  "features": ["live-preview", "katex", "mermaid", "file-tree"]
}
\`\`\`

### 2.7 Mathematical Typesetting (KaTeX)

Inline expressions blend seamlessly into sentences, such as Einstein’s mass–energy equivalence $E = mc^2$ or Euler’s identity $e^{i\\pi} + 1 = 0$.

Display equations render on their own centered block:

$$
\\sum_{i=1}^{n} i = \\frac{n(n+1)}{2}
$$

$$
\\int_{-\\infty}^{\\infty} e^{-x^2}\\,dx = \\sqrt{\\pi}
$$

### 2.8 Diagrams (Mermaid)

Embed flowcharts, sequence diagrams, ER diagrams, timelines, and more directly in Markdown:

\`\`\`mermaid
flowchart LR
  A[".md Source Text"] --> B["Marked Lexer (GFM)"]
  B --> C["Block Pipeline"]
  C --> D["HTML + DOMPurify"]
  C --> E["KaTeX Math"]
  C --> F["Mermaid SVG"]
  C --> G["Interactive Tree"]
\`\`\`

### 2.9 Interactive File Trees (\`tree\`)

Document folder structures with automatic file-type icons, aligned inline comments (\`#\` or \`//\`), folder expand/collapse, and a **Raw** toggle:

\`\`\`tree
scripta-app/
├── src/
│   ├── app/              # Shell, navigation & global menus
│   ├── core/             # Types, commands, data & storage
│   └── features/
│       ├── editor/       // CodeMirror 6, search & insert pickers
│       ├── preview/      // Markdown, Mermaid, LaTeX & SVG engines
│       ├── scripts/      // Background Web Worker transforms
│       └── workspace/    // Multi-workspace & vault locking
├── public/
│   └── data/             # Curated character & emoticon catalogs
├── package.json
└── README.md
\`\`\`

### 2.10 Vector Graphics (SVG)

Scripta safely renders sanitized inline and fenced SVG graphics directly inside your document:

\`\`\`svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 90" width="360" height="90">
  <rect x="2" y="2" width="356" height="86" rx="12" fill="none" stroke="currentColor" stroke-opacity="0.25" stroke-width="2" />
  <circle cx="52" cy="45" r="22" fill="#a6e3a1" fill-opacity="0.25" stroke="#a6e3a1" stroke-width="2" />
  <text x="52" y="51" text-anchor="middle" font-family="sans-serif" font-size="16" font-weight="700" fill="#a6e3a1">M↓</text>
  <text x="94" y="40" font-family="sans-serif" font-size="15" font-weight="600" fill="currentColor">Sanitized Vector Preview</text>
  <text x="94" y="60" font-family="monospace" font-size="12" fill="currentColor" fill-opacity="0.65">DOMPurify-protected SVG block</text>
</svg>
\`\`\`

### 2.11 Collapsible Raw HTML (\`<details>\`)

Safe structural HTML blocks work seamlessly alongside Markdown:

<details>
<summary><strong>Click to expand: Why does Markdown allow inline HTML?</strong></summary>

Because Markdown was originally designed as a *writing format for the web*, not a replacement for every single HTML tag. When you need collapsible sections (\`<details>\`), keyboard hints, or semantic structure not covered by core Markdown, safe HTML fills the gap — and Scripta sanitizes it through **DOMPurify** to keep previews secure.

</details>

---

## 3. History & Evolution of Text Formatting and Markdown

Markdown did not appear in a vacuum. It grew out of **fifty years of trying to balance machine precision with human readability**:

1. **1960s–1970s — Early Markup & Typesetting**
   - **RUNOFF (1964)** pioneered embedded formatting commands inside plain text.
   - **GML (1969)** and later **SGML (1986)** introduced *descriptive markup*: labeling what text *is* (heading, list, quote) instead of how to print it.
   - **TeX (1978)** by Donald Knuth revolutionized mathematical and book-quality typesetting, followed by **LaTeX (1984)** by Leslie Lamport.
2. **1980s–1990s — Plain-Text Conventions & the Web**
   - On **Usenet, email, and BBS forums**, writers invented informal plain-text conventions: \`*emphasis*\`, \`_underline_\`, \`> quoted replies\`, and \`----\` dividers.
   - **HTML (1991)** brought hypertext to the web, making publishing global — yet raw HTML tags (\`<h1>\`, \`<ul>\`, \`<blockquote>\`) felt noisy when reading or drafting prose.
   - Early lightweight markup languages emerged to bridge that gap: **Setext (1992)**, **Textile (2002)**, and **reStructuredText (2002)**.
3. **2004 — John Gruber & Aaron Swartz Create Markdown**
   - In March 2004, **John Gruber** released Markdown (with significant collaboration and testing from **Aaron Swartz**).
   - Inspired directly by plain-text email conventions, Markdown made reading source text effortless while compiling cleanly into valid XHTML/HTML.
4. **2008–2013 — Explosive Adoption & Fragmentation**
   - Platforms like **GitHub (2008)**, **Stack Overflow**, and **Reddit** adopted Markdown as their default writing language.
   - Because Gruber’s original specification left edge cases ambiguous, dozens of incompatible "flavors" sprung up (MultiMarkdown, Pandoc Markdown, PHP Markdown Extra, Kramdown).
5. **2014 — CommonMark Standardizes the Core**
   - A community group led by John MacFarlane, Jeff Atwood, and others launched **CommonMark** to provide an unambiguous specification and comprehensive test suite for core Markdown behavior.
6. **2017 — GitHub Flavored Markdown (GFM)**
   - GitHub formally published the **GFM specification** as a strict superset of CommonMark, standardizing **tables**, **task list items**, **strikethrough**, **autolinks**, and later **alerts/callouts**.
7. **2020s — Knowledge Graphs, Docs-as-Code & AI**
   - Today Markdown powers **README files**, **technical documentation** (Docusaurus, VitePress, MkDocs), **component prose** (MDX), **personal knowledge tools** (Obsidian, Logseq), and has become the **de facto structured output language for modern AI assistants**.

---

## 4. Beyond Default Markdown: Extra Tools Built Into Scripta

Standard Markdown only defines basic text blocks. **Scripta** turns a single \`.md\` file into a complete writing and engineering workbench:

| Category | Extra Capabilities in Scripta |
| :--- | :--- |
| **Preview Extensions** | Interactive **File Tree** (\`\`\`tree\`\`\`), **Mermaid** diagrams, **KaTeX** math, sanitized **SVG** preview, **GitHub Alerts**, and clickable **task checkboxes**. |
| **Navigation & Sync** | Auto-generated **Outline** drawer for H1–H6 headings, **2-way line sync** between editor and preview, and **Line Bookmarks** (\`Ctrl+F2\`). |
| **Editor Power Tools** | **CodeMirror 6** syntax highlighting, smart autocomplete, **Find & Replace** (\`Ctrl+F\` — Dialog & Compact bar), code folding, word wrap, line operations, blank cleanup, and **Convert Case**. |
| **Characters & Emoticons** | **Insert Character** (\`Alt+I\`) for Unicode/invisible symbols, **Insert Emoticon** (\`Alt+E\`) for curated kaomoji & text faces, **Date & Time** (\`F5\`), and **Toggle Unicode Hex** (\`Alt+X\`). |
| **Export & Sharing** | One-click **Export to HTML**, **Print / Save as PDF**, **Copy Document**, and native **Share** integration. |
| **Local-First & Automation** | Multi-tab **Workspaces** with optional **Vault Lock**, **IndexedDB** auto-save, native disk **Open/Save** (File System Access API + fallback), **Cloud/Folder Sync**, and background **Web Worker Scripts**. |
| **File Hygiene** | Live **Encoding** switcher (UTF-8, UTF-16, Windows-1252, etc.), **LF / CRLF** line-ending toggle, and **Lock File (Read-Only)** mode. |

> [!TIP]
> **Try it right now:**
> 1. Click a **task checkbox** in Section 2.3 to watch the raw Markdown update automatically.
> 2. Collapse and expand folders inside the **File Tree** in Section 2.9, then try its **Raw** button.
> 3. Press **\`Alt+I\`** to insert a special Unicode character or **\`Alt+E\`** to browse emoticons and kaomoji.
> 4. Open **Outline** in the preview header to jump straight between sections.
`;
