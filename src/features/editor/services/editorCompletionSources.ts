import { EditorState, Prec, type Extension } from "@codemirror/state";
import { EditorView, keymap } from "@codemirror/view";
import {
  acceptCompletion,
  autocompletion,
  completeAnyWord,
  completionKeymap,
  completionStatus,
  snippetCompletion,
  startCompletion,
  type Completion,
  type CompletionContext,
  type CompletionResult,
  type CompletionSource,
} from "@codemirror/autocomplete";
import type {
  AutocompleteMode,
  SupportedLanguage,
} from "../../../core/types/file.types";

const CODE_LANGUAGES = new Set<SupportedLanguage>([
  "javascript",
  "typescript",
  "html",
  "css",
  "json",
  "python",
  "svg",
  "xml",
  "mermaid",
  "latex",
  "sql",
  "yaml",
]);

/**
 * Returns true for structured/code languages where typing-triggered
 * autocompletion is helpful (false for prose like markdown/plaintext).
 */
export function isCodeLanguage(language: SupportedLanguage): boolean {
  return CODE_LANGUAGES.has(language);
}

const MARKDOWN_FENCE_LANGUAGES = [
  "mermaid",
  "tree",
  "typescript",
  "javascript",
  "json",
  "bash",
  "python",
  "html",
  "css",
  "sql",
  "yaml",
  "latex",
] as const;

const MARKDOWN_FENCE_COMPLETIONS: readonly Completion[] =
  MARKDOWN_FENCE_LANGUAGES.map((lang) =>
    snippetCompletion(`\`\`\`${lang}\n#{}\n\`\`\``, {
      label: `\`\`\`${lang}`,
      type: "snippet",
      detail: lang === "tree" ? "file tree block" : `${lang} code block`,
      boost: lang === "mermaid" || lang === "tree" ? 4 : 2,
    }),
  );

const MARKDOWN_ALERT_TYPES = [
  "NOTE",
  "TIP",
  "IMPORTANT",
  "WARNING",
  "CAUTION",
] as const;

const MARKDOWN_ALERT_COMPLETIONS: readonly Completion[] =
  MARKDOWN_ALERT_TYPES.map((kind) =>
    snippetCompletion(`> [!${kind}]\n> #{message}`, {
      label: `> [!${kind}]`,
      type: "snippet",
      detail: "GFM alert callout",
      boost: 3,
    }),
  );

const MARKDOWN_SNIPPET_COMPLETIONS: readonly Completion[] = [
  ...MARKDOWN_FENCE_COMPLETIONS,
  ...MARKDOWN_ALERT_COMPLETIONS,
  snippetCompletion(
    "| #{Header 1} | #{Header 2} |\n| --- | --- |\n| #{Cell 1} | #{Cell 2} |",
    {
      label: "table",
      type: "snippet",
      detail: "Markdown table",
      boost: 3,
    },
  ),
  snippetCompletion(
    "---\ntitle: #{Document Title}\ndate: #{2026-01-01}\n---\n",
    {
      label: "frontmatter",
      type: "snippet",
      detail: "YAML frontmatter",
      boost: 2,
    },
  ),
  snippetCompletion("- [ ] #{Task 1}\n- [ ] #{Task 2}", {
    label: "tasklist",
    type: "snippet",
    detail: "GFM checklist",
    boost: 2,
  }),
  snippetCompletion("$$\n#{E = mc^2}\n$$", {
    label: "math",
    type: "snippet",
    detail: "LaTeX block equation",
    boost: 2,
  }),
  snippetCompletion(
    "```mermaid\nflowchart TD\n  #{A}[Start] --> #{B}[End]\n```",
    {
      label: "mermaid-flowchart",
      type: "snippet",
      detail: "Mermaid flowchart block",
      boost: 3,
    },
  ),
  snippetCompletion(
    "```mermaid\nsequenceDiagram\n  #{Alice}->>#{Bob}: Hello\n```",
    {
      label: "mermaid-sequence",
      type: "snippet",
      detail: "Mermaid sequence diagram",
      boost: 3,
    },
  ),
  snippetCompletion(
    "```tree\n#{project}/\n├── #{src}/\n│   └── #{index.ts} # entry point\n└── #{README.md}\n```",
    {
      label: "file-tree",
      type: "snippet",
      detail: "Interactive file tree block",
      boost: 3,
    },
  ),
  snippetCompletion("[#{text}](#{https://})", {
    label: "link",
    type: "snippet",
    detail: "Markdown link",
  }),
  snippetCompletion("![#{alt}](#{url})", {
    label: "image",
    type: "snippet",
    detail: "Markdown image",
  }),
];

/**
 * Returns the Mermaid diagram code preceding the cursor when the cursor sits
 * inside an unclosed fenced `mermaid` / `mmd` block, otherwise `null`.
 */
export function findEnclosingMermaidFence(
  textBeforeCursor: string,
): string | null {
  const lines = textBeforeCursor.split("\n");
  let openFence: { char: string; len: number; startIdx: number } | null = null;

  for (let i = 0; i < lines.length - 1; i++) {
    const trimmed = lines[i].trimStart();
    const fenceMatch = /^(`{3,}|~{3,})\s*(.*)$/.exec(trimmed);
    if (!fenceMatch) continue;
    const [, marker, info] = fenceMatch;
    if (!openFence) {
      openFence = { char: marker[0], len: marker.length, startIdx: i };
    } else if (
      marker[0] === openFence.char &&
      marker.length >= openFence.len &&
      info.trim() === ""
    ) {
      openFence = null;
    }
  }

  if (!openFence) return null;
  const openInfo = lines[openFence.startIdx]
    .trimStart()
    .replace(/^(`{3,}|~{3,})\s*/, "")
    .split(/\s+/)[0]
    .toLowerCase();
  if (openInfo !== "mermaid" && openInfo !== "mmd") {
    return null;
  }

  return lines.slice(openFence.startIdx + 1).join("\n");
}

/**
 * Markdown CompletionSource tailored for Scripta (code fences, GFM alerts,
 * tables, LaTeX math, Mermaid blocks). Delegates directly to
 * `mermaidCompletionSource` when cursor is inside a fenced `mermaid` block.
 */
export const markdownCompletionSource: CompletionSource = (
  context: CompletionContext,
): CompletionResult | null => {
  const textBefore = context.state.doc.sliceString(0, context.pos);
  const mermaidSlice = findEnclosingMermaidFence(textBefore);
  if (mermaidSlice !== null) {
    return runMermaidCompletion(context, mermaidSlice);
  }

  const fenceMatch = context.matchBefore(/```[a-zA-Z0-9_-]*$/);
  if (fenceMatch) {
    return {
      from: fenceMatch.from,
      options: [...MARKDOWN_FENCE_COMPLETIONS],
      validFor: /^```[a-zA-Z0-9_-]*$/,
    };
  }

  const alertMatch = context.matchBefore(/>\s*\[![A-Z]*$/);
  if (alertMatch) {
    return {
      from: alertMatch.from,
      options: [...MARKDOWN_ALERT_COMPLETIONS],
      validFor: /^>\s*\[![A-Z]*$/,
    };
  }

  const word = context.matchBefore(/[a-zA-Z-]+$/);
  if (word) {
    return {
      from: word.from,
      options: [...MARKDOWN_SNIPPET_COMPLETIONS],
      validFor: /^[a-zA-Z-]*$/,
    };
  }

  if (context.explicit) {
    return {
      from: context.pos,
      options: [...MARKDOWN_SNIPPET_COMPLETIONS],
    };
  }

  return null;
};

export type MermaidDiagramKind =
  | "flowchart"
  | "sequence"
  | "er"
  | "class"
  | "state"
  | "gantt"
  | "generic";

const MERMAID_HEADER_COMPLETIONS: readonly Completion[] = [
  { label: "flowchart TD", type: "keyword", detail: "Top-down flowchart", boost: 6 },
  { label: "flowchart LR", type: "keyword", detail: "Left-right flowchart", boost: 6 },
  { label: "sequenceDiagram", type: "keyword", detail: "Sequence diagram", boost: 6 },
  { label: "classDiagram", type: "keyword", detail: "Class diagram", boost: 5 },
  { label: "erDiagram", type: "keyword", detail: "Entity-relationship diagram", boost: 5 },
  { label: "stateDiagram-v2", type: "keyword", detail: "State diagram v2", boost: 5 },
  { label: "gantt", type: "keyword", detail: "Gantt chart", boost: 4 },
  { label: "pie title", type: "keyword", detail: "Pie chart", boost: 4 },
  { label: "mindmap", type: "keyword", detail: "Mindmap diagram", boost: 3 },
  { label: "gitGraph", type: "keyword", detail: "Git commit graph", boost: 3 },
  { label: "timeline", type: "keyword", detail: "Timeline diagram", boost: 3 },
  { label: "quadrantChart", type: "keyword", detail: "Quadrant chart", boost: 3 },
  { label: "xychart-beta", type: "keyword", detail: "XY chart", boost: 3 },
  { label: "journey", type: "keyword", detail: "User journey", boost: 3 },
  { label: "kanban", type: "keyword", detail: "Kanban board", boost: 3 },
  { label: "architecture-beta", type: "keyword", detail: "Architecture diagram", boost: 3 },
  snippetCompletion("%%{init: {'theme': '#{default}'}}%%", {
    label: "%%{init}",
    type: "keyword",
    detail: "Diagram init directive",
    boost: 2,
  }),
];

const MERMAID_COMMON_KEYWORDS: readonly Completion[] = [
  { label: "end", type: "keyword", detail: "Close block" },
  { label: "classDef", type: "keyword", detail: "Define node style class" },
  { label: "style", type: "keyword", detail: "Inline node style" },
  { label: "linkStyle", type: "keyword", detail: "Inline edge style" },
  { label: "click", type: "keyword", detail: "Interactive link/callback" },
  { label: "accTitle:", type: "keyword", detail: "Accessibility title" },
  { label: "accDescr:", type: "keyword", detail: "Accessibility description" },
];

const MERMAID_FLOWCHART_KEYWORDS: readonly Completion[] = [
  snippetCompletion("subgraph #{id}[#{Title}]\n  #{}\nend", {
    label: "subgraph",
    type: "keyword",
    detail: "Flowchart subgraph block",
    boost: 5,
  }),
  { label: "direction LR", type: "keyword", detail: "Left-to-right direction", boost: 4 },
  { label: "direction TB", type: "keyword", detail: "Top-to-bottom direction", boost: 4 },
];

const MERMAID_SEQUENCE_KEYWORDS: readonly Completion[] = [
  { label: "participant", type: "keyword", detail: "Sequence participant", boost: 5 },
  { label: "actor", type: "keyword", detail: "Sequence actor", boost: 5 },
  { label: "autonumber", type: "keyword", detail: "Auto-number messages", boost: 4 },
  { label: "activate", type: "keyword", detail: "Activate lifeline", boost: 4 },
  { label: "deactivate", type: "keyword", detail: "Deactivate lifeline", boost: 4 },
  snippetCompletion("loop #{condition}\n  #{}\nend", {
    label: "loop",
    type: "keyword",
    detail: "Sequence loop block",
    boost: 4,
  }),
  snippetCompletion("alt #{condition}\n  #{}\nelse #{other}\n  #{}\nend", {
    label: "alt",
    type: "keyword",
    detail: "Sequence conditional block",
    boost: 4,
  }),
  { label: "else", type: "keyword", detail: "Alt branch" },
  snippetCompletion("opt #{description}\n  #{}\nend", {
    label: "opt",
    type: "keyword",
    detail: "Sequence optional block",
  }),
  snippetCompletion("par #{branch A}\n  #{}\nand #{branch B}\n  #{}\nend", {
    label: "par",
    type: "keyword",
    detail: "Sequence parallel block",
  }),
  { label: "note right of", type: "keyword", detail: "Sequence note" },
  { label: "note left of", type: "keyword", detail: "Sequence note" },
  { label: "note over", type: "keyword", detail: "Spanning note" },
];

const MERMAID_STATE_KEYWORDS: readonly Completion[] = [
  snippetCompletion("state #{Name} {\n  #{}\n}", {
    label: "state",
    type: "keyword",
    detail: "Composite state block",
    boost: 5,
  }),
  { label: "note right of", type: "keyword", detail: "State note" },
  { label: "direction LR", type: "keyword", detail: "Left-to-right layout" },
];

const MERMAID_CLASS_KEYWORDS: readonly Completion[] = [
  snippetCompletion("class #{Name} {\n  +#{field}\n}", {
    label: "class",
    type: "keyword",
    detail: "Class definition block",
    boost: 5,
  }),
  { label: "namespace", type: "keyword", detail: "Namespace block" },
  { label: "note for", type: "keyword", detail: "Class note" },
];

const MERMAID_GANTT_KEYWORDS: readonly Completion[] = [
  { label: "title", type: "keyword", detail: "Chart title", boost: 5 },
  { label: "dateFormat YYYY-MM-DD", type: "keyword", detail: "Date format", boost: 5 },
  { label: "axisFormat", type: "keyword", detail: "Axis date format", boost: 4 },
  { label: "section", type: "keyword", detail: "Gantt section", boost: 5 },
  { label: "excludes weekends", type: "keyword", detail: "Exclude weekends" },
];

const MERMAID_ARROWS_BY_KIND: Record<MermaidDiagramKind, readonly Completion[]> = {
  flowchart: [
    { label: "-->", type: "text", detail: "Solid arrow", boost: 5 },
    { label: "-.->", type: "text", detail: "Dotted arrow", boost: 4 },
    { label: "==>", type: "text", detail: "Thick arrow", boost: 4 },
    { label: "---", type: "text", detail: "Solid link" },
    { label: "<-->", type: "text", detail: "Bidirectional arrow" },
  ],
  sequence: [
    { label: "->>", type: "text", detail: "Solid sequence arrow", boost: 5 },
    { label: "-->>", type: "text", detail: "Async dashed reply", boost: 5 },
    { label: "-x", type: "text", detail: "Cross-end arrow", boost: 3 },
    { label: "--x", type: "text", detail: "Dashed cross arrow", boost: 3 },
    { label: "-)", type: "text", detail: "Open async arrow", boost: 3 },
  ],
  er: [
    { label: "||--o{", type: "text", detail: "One to zero-or-more", boost: 5 },
    { label: "||--|{", type: "text", detail: "One to one-or-more", boost: 5 },
    { label: "||--||", type: "text", detail: "One to one", boost: 4 },
    { label: "}o--o{", type: "text", detail: "Many to many", boost: 4 },
  ],
  class: [
    { label: "<|--", type: "text", detail: "Inheritance", boost: 5 },
    { label: "*--", type: "text", detail: "Composition", boost: 5 },
    { label: "o--", type: "text", detail: "Aggregation", boost: 4 },
    { label: "-->", type: "text", detail: "Association", boost: 4 },
    { label: "..>", type: "text", detail: "Dependency", boost: 4 },
  ],
  state: [
    { label: "-->", type: "text", detail: "State transition", boost: 5 },
  ],
  gantt: [],
  generic: [
    { label: "-->", type: "text", detail: "Solid arrow" },
    { label: "-.->", type: "text", detail: "Dotted arrow" },
    { label: "==>", type: "text", detail: "Thick arrow" },
    { label: "->>", type: "text", detail: "Solid sequence arrow" },
    { label: "-->>", type: "text", detail: "Async sequence arrow" },
  ],
};

/**
 * Infers the Mermaid diagram kind from the first non-comment, non-directive header line.
 */
export function detectMermaidDiagramKind(code: string): MermaidDiagramKind {
  const lines = code.split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith("%%")) continue;
    if (/^(?:flowchart|graph)\b/.test(line)) return "flowchart";
    if (/^sequenceDiagram\b/.test(line)) return "sequence";
    if (/^erDiagram\b/.test(line)) return "er";
    if (/^classDiagram\b/.test(line)) return "class";
    if (/^stateDiagram(?:-v2)?\b/.test(line)) return "state";
    if (/^gantt\b/.test(line)) return "gantt";
    break;
  }
  return "generic";
}

function getMermaidOptionsForKind(kind: MermaidDiagramKind): Completion[] {
  const kindKeywords =
    kind === "flowchart"
      ? MERMAID_FLOWCHART_KEYWORDS
      : kind === "sequence"
        ? MERMAID_SEQUENCE_KEYWORDS
        : kind === "state"
          ? MERMAID_STATE_KEYWORDS
          : kind === "class"
            ? MERMAID_CLASS_KEYWORDS
            : kind === "gantt"
              ? MERMAID_GANTT_KEYWORDS
              : [
                  ...MERMAID_FLOWCHART_KEYWORDS,
                  ...MERMAID_SEQUENCE_KEYWORDS,
                ];

  return [
    ...kindKeywords,
    ...MERMAID_COMMON_KEYWORDS,
    ...(kind === "generic" ? MERMAID_HEADER_COMPLETIONS : []),
    ...MERMAID_ARROWS_BY_KIND[kind],
  ];
}

function runMermaidCompletion(
  context: CompletionContext,
  mermaidCodeBeforeCursor: string,
): CompletionResult | null {
  const kind = detectMermaidDiagramKind(mermaidCodeBeforeCursor);
  const arrowMatch = context.matchBefore(/[-=.><|o}x]+$/);
  if (arrowMatch && /^[-=.><|o}x]{2,}$/.test(arrowMatch.text)) {
    const arrows =
      kind === "generic"
        ? MERMAID_ARROWS_BY_KIND.generic
        : MERMAID_ARROWS_BY_KIND[kind];
    if (arrows.length === 0) return null;
    return {
      from: arrowMatch.from,
      options: [...arrows],
      validFor: /^[-=.><|o}x]*$/,
    };
  }

  const word = context.matchBefore(/(?:%%\{|[A-Za-z][A-Za-z0-9_-]*)$/);
  if (word) {
    const isHeaderPhase = kind === "generic";
    return {
      from: word.from,
      options: isHeaderPhase
        ? [...MERMAID_HEADER_COMPLETIONS, ...getMermaidOptionsForKind("generic")]
        : getMermaidOptionsForKind(kind),
      validFor: /^[%{}A-Za-z0-9_-]*$/,
    };
  }

  if (context.explicit) {
    return {
      from: context.pos,
      options:
        kind === "generic"
          ? [...MERMAID_HEADER_COMPLETIONS, ...getMermaidOptionsForKind("generic")]
          : getMermaidOptionsForKind(kind),
    };
  }

  return null;
}

/**
 * Context-aware Mermaid CompletionSource shared between standalone `.mmd` tabs
 * and fenced ```` ```mermaid ```` blocks inside Markdown.
 */
export const mermaidCompletionSource: CompletionSource = (
  context: CompletionContext,
): CompletionResult | null => {
  const codeBeforeCursor = context.state.doc.sliceString(0, context.pos);
  return runMermaidCompletion(context, codeBeforeCursor);
};

/**
 * Builds the dynamic CodeMirror 6 autocompletion extension for Main CodeEditor
 * according to the active language and user's `autocompleteMode` preference.
 */
export function buildEditorAutocompleteExtension(
  language: SupportedLanguage,
  mode: AutocompleteMode,
): Extension {
  if (mode === "off") return [];

  const activateOnTyping = mode === "smart" && isCodeLanguage(language);

  const extraSources: CompletionSource[] = [];
  const triggerExtensions: Extension[] = [];
  if (language === "markdown") {
    extraSources.push(markdownCompletionSource);
    if (mode === "smart") {
      // In smart mode, keep normal prose quiet while auto-opening completion
      // on structured Markdown triggers (code fences, GFM alerts, or inside mermaid fences).
      triggerExtensions.push(
        EditorView.updateListener.of((update) => {
          if (!update.docChanged || !update.selectionSet) return;
          if (!update.transactions.some((tr) => tr.isUserEvent("input.type"))) {
            return;
          }
          if (completionStatus(update.state) !== null) return;
          const pos = update.state.selection.main.head;
          const line = update.state.doc.lineAt(pos);
          const beforeOnLine = line.text.slice(0, pos - line.from);
          const shouldOpen =
            /```[a-zA-Z0-9_-]*$/.test(beforeOnLine) ||
            />\s*\[![A-Z]*$/.test(beforeOnLine) ||
            findEnclosingMermaidFence(update.state.doc.sliceString(0, pos)) !==
              null;
          if (!shouldOpen) return;
          const view = update.view;
          queueMicrotask(() => {
            if (view.hasFocus && completionStatus(view.state) === null) {
              startCompletion(view);
            }
          });
        }),
      );
    }
  } else if (language === "mermaid") {
    extraSources.push(mermaidCompletionSource);
  }
  extraSources.push(completeAnyWord);

  return [
    autocompletion({
      activateOnTyping,
      icons: true,
      maxRenderedOptions: 30,
    }),
    EditorState.languageData.of(() =>
      extraSources.map((autocomplete) => ({ autocomplete })),
    ),
    ...triggerExtensions,
    Prec.high(keymap.of([{ key: "Tab", run: acceptCompletion }])),
    keymap.of(completionKeymap),
  ];
}
