import { EditorState, Prec, type Extension } from "@codemirror/state";
import { keymap, tooltips } from "@codemirror/view";
import { getCodeMirrorTooltipPortal } from "../../../shared/utils/cmTooltipPortal";
import {
  acceptCompletion,
  autocompletion,
  completeAnyWord,
  completionKeymap,
  snippetCompletion,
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
      detail: `${lang} code block`,
      boost: lang === "mermaid" ? 4 : 2,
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
 * Markdown CompletionSource tailored for Scripta (code fences, GFM alerts,
 * tables, LaTeX math, Mermaid blocks). Triggers explicitly (Ctrl+Space).
 */
export const markdownCompletionSource: CompletionSource = (
  context: CompletionContext,
): CompletionResult | null => {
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

const MERMAID_COMPLETIONS: readonly Completion[] = [
  // Diagram headers
  { label: "flowchart TD", type: "keyword", detail: "Top-down flowchart", boost: 5 },
  { label: "flowchart LR", type: "keyword", detail: "Left-right flowchart", boost: 5 },
  { label: "sequenceDiagram", type: "keyword", detail: "Sequence diagram", boost: 5 },
  { label: "classDiagram", type: "keyword", detail: "Class diagram", boost: 5 },
  { label: "erDiagram", type: "keyword", detail: "Entity-relationship diagram", boost: 4 },
  { label: "stateDiagram-v2", type: "keyword", detail: "State diagram v2", boost: 4 },
  { label: "gantt", type: "keyword", detail: "Gantt chart", boost: 4 },
  { label: "pie title", type: "keyword", detail: "Pie chart", boost: 4 },
  { label: "mindmap", type: "keyword", detail: "Mindmap diagram", boost: 3 },
  { label: "gitGraph", type: "keyword", detail: "Git commit graph", boost: 3 },
  // Keywords & directives
  snippetCompletion("subgraph #{id}[#{Title}]\n  #{}\nend", {
    label: "subgraph",
    type: "keyword",
    detail: "Flowchart subgraph block",
    boost: 3,
  }),
  { label: "end", type: "keyword", detail: "Close block" },
  { label: "participant", type: "keyword", detail: "Sequence participant" },
  { label: "actor", type: "keyword", detail: "Sequence actor" },
  { label: "activate", type: "keyword", detail: "Activate lifeline" },
  { label: "deactivate", type: "keyword", detail: "Deactivate lifeline" },
  snippetCompletion("loop #{condition}\n  #{}\nend", {
    label: "loop",
    type: "keyword",
    detail: "Sequence loop block",
  }),
  snippetCompletion("alt #{condition}\n  #{}\nelse #{other}\n  #{}\nend", {
    label: "alt",
    type: "keyword",
    detail: "Sequence conditional block",
  }),
  { label: "else", type: "keyword", detail: "Alt branch" },
  snippetCompletion("opt #{description}\n  #{}\nend", {
    label: "opt",
    type: "keyword",
    detail: "Sequence optional block",
  }),
  { label: "note right of", type: "keyword", detail: "Sequence note" },
  { label: "note left of", type: "keyword", detail: "Sequence note" },
  { label: "classDef", type: "keyword", detail: "Define node style class" },
  { label: "style", type: "keyword", detail: "Inline node style" },
  { label: "click", type: "keyword", detail: "Interactive link/callback" },
  // Connectors
  { label: "-->", type: "text", detail: "Solid arrow" },
  { label: "-.->", type: "text", detail: "Dotted arrow" },
  { label: "==>", type: "text", detail: "Thick arrow" },
  { label: "-->>", type: "text", detail: "Async sequence arrow" },
  { label: "->>", type: "text", detail: "Solid sequence arrow" },
];

/**
 * Mermaid CompletionSource for diagram headers, block keywords, and arrows.
 */
export const mermaidCompletionSource: CompletionSource = (
  context: CompletionContext,
): CompletionResult | null => {
  const arrowMatch = context.matchBefore(/[-=.>]+$/);
  if (arrowMatch && /^[-=.]+/.test(arrowMatch.text)) {
    const arrows = MERMAID_COMPLETIONS.filter((c) => c.type === "text");
    return {
      from: arrowMatch.from,
      options: arrows,
      validFor: /^[-=.>]*$/,
    };
  }

  const word = context.matchBefore(/[A-Za-z][A-Za-z0-9_-]*$/);
  if (word) {
    return {
      from: word.from,
      options: [...MERMAID_COMPLETIONS],
      validFor: /^[A-Za-z0-9_-]*$/,
    };
  }

  if (context.explicit) {
    return {
      from: context.pos,
      options: [...MERMAID_COMPLETIONS],
    };
  }

  return null;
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
  if (language === "markdown") {
    extraSources.push(markdownCompletionSource);
  } else if (language === "mermaid") {
    extraSources.push(mermaidCompletionSource);
  }
  extraSources.push(completeAnyWord);

  return [
    tooltips({ parent: getCodeMirrorTooltipPortal(), position: "fixed" }),
    autocompletion({
      activateOnTyping,
      icons: true,
      maxRenderedOptions: 30,
    }),
    EditorState.languageData.of(() =>
      extraSources.map((autocomplete) => ({ autocomplete })),
    ),
    Prec.high(keymap.of([{ key: "Tab", run: acceptCompletion }])),
    keymap.of(completionKeymap),
  ];
}
