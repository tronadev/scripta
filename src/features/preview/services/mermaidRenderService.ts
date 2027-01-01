import type {
  MermaidFlowchartCurve,
  MermaidLook,
  MermaidTheme,
  ThemeMode,
} from "../../../core/types/file.types";

export interface MermaidRenderOptions {
  theme?: MermaidTheme;
  look?: MermaidLook;
  flowchartCurve?: MermaidFlowchartCurve;
}

export interface MermaidOptionMeta<T> {
  value: T;
  label: string;
}

export const MERMAID_THEME_OPTIONS: readonly MermaidOptionMeta<MermaidTheme>[] =
  [
    { value: "auto", label: "Auto" },
    { value: "dark", label: "Dark" },
    { value: "default", label: "Default (Light)" },
    { value: "forest", label: "Forest" },
    { value: "neutral", label: "Neutral" },
  ];

export const MERMAID_LOOK_OPTIONS: readonly MermaidOptionMeta<MermaidLook>[] = [
  { value: "classic", label: "Classic" },
  { value: "handDrawn", label: "Hand-Drawn" },
  { value: "neo", label: "Neo" },
];

export const MERMAID_CURVE_OPTIONS: readonly MermaidOptionMeta<MermaidFlowchartCurve>[] =
  [
    { value: "basis", label: "Basis (Smooth)" },
    { value: "linear", label: "Linear" },
    { value: "stepBefore", label: "Step" },
    { value: "monotoneX", label: "Monotone" },
    { value: "rounded", label: "Rounded (ELK)" },
  ];

export const MERMAID_STARTERS: ReadonlyArray<{ label: string; code: string }> =
  [
    {
      label: "Flowchart",
      code: `flowchart TD
  A[Start] --> B{Valid Input?}
  B -->|Yes| C[Process Data]
  B -->|No| D[Show Warning]
  C --> E[Done]`,
    },
    {
      label: "Sequence",
      code: `sequenceDiagram
  participant User
  participant App
  participant Storage
  User->>App: Edit Document
  App->>Storage: Auto-Save (1s)
  Storage-->>App: Saved`,
    },
    {
      label: "ER Diagram",
      code: `erDiagram
  WORKSPACE ||--o{ TAB : contains
  TAB {
    string id
    string name
    string language
  }`,
    },
    {
      label: "State",
      code: `stateDiagram-v2
  [*] --> Idle
  Idle --> Editing: Open Tab
  Editing --> Saved: Auto-Save
  Saved --> Editing: Modify
  Saved --> [*]`,
    },
    {
      label: "Class",
      code: `classDiagram
  class Document {
    +string id
    +string name
    +save()
  }
  class PreviewAdapter {
    +render(doc)
  }
  Document --> PreviewAdapter`,
    },
    {
      label: "Gantt",
      code: `gantt
  title Release Roadmap
  dateFormat YYYY-MM-DD
  section Core
    Design       :a1, 2026-01-01, 5d
    Implement    :after a1, 10d
  section QA
    Verify       :5d`,
    },
  ];

const ERROR_LINE_PATTERNS = [
  /\bline\s+(\d+)\b/i,
  /\bln\s*[:#]?\s*(\d+)\b/i,
];

/**
 * Extracts a 1-based line number from a Mermaid parse/lexical error message, if present.
 */
export function extractMermaidErrorLine(message: string | null): number | null {
  if (!message) return null;
  for (const pattern of ERROR_LINE_PATTERNS) {
    const match = pattern.exec(message);
    if (match) {
      const parsed = Number.parseInt(match[1], 10);
      if (Number.isFinite(parsed) && parsed >= 1) {
        return parsed;
      }
    }
  }
  return null;
}

export interface MermaidErrorTarget {
  message: string;
  /** 1-based line within the Mermaid diagram code itself. */
  relativeLine: number | null;
  /** 1-based line within the host document (`lineOffset + relativeLine`). */
  documentLine: number | null;
}

/**
 * Normalizes a thrown Mermaid error and resolves the target document line.
 * Pass `lineOffset = 0` for standalone `.mmd` files, or the opening fence line
 * (`data-source-line` of `<pre>`) for embedded Markdown blocks.
 */
export function resolveMermaidErrorTarget(
  error: unknown,
  lineOffset = 0,
): MermaidErrorTarget {
  const rawMessage = error instanceof Error ? error.message : String(error);
  const message = rawMessage.trim() || "Invalid Mermaid Syntax";
  const relativeLine = extractMermaidErrorLine(message);
  const documentLine =
    relativeLine !== null ? Math.max(1, lineOffset + relativeLine) : null;
  return { message, relativeLine, documentLine };
}

/**
 * Builds a deterministic cache key for Mermaid SVG caching across theme/look/curve changes.
 */
export function buildMermaidCacheKey(
  code: string,
  options: MermaidTheme | MermaidRenderOptions,
  effectiveAppTheme: ThemeMode,
): string {
  const normalized = normalizeRenderOptions(options);
  return `${effectiveAppTheme}::${normalized.theme}::${normalized.look}::${normalized.flowchartCurve}::${code}`;
}

/**
 * Normalizes a theme or full options object into `MermaidRenderOptions`.
 */
function normalizeRenderOptions(
  options: MermaidTheme | MermaidRenderOptions = "auto",
): Required<MermaidRenderOptions> {
  if (typeof options === "string") {
    return {
      theme: options,
      look: "classic",
      flowchartCurve: "basis",
    };
  }
  return {
    theme: options.theme ?? "auto",
    look: options.look ?? "classic",
    flowchartCurve: options.flowchartCurve ?? "basis",
  };
}

/**
 * Maps user setting / system theme into an official Mermaid theme string.
 */
export function resolveMermaidTheme(
  configuredTheme: MermaidTheme = "auto",
  appTheme: ThemeMode = "dark",
): string {
  if (configuredTheme !== "auto") {
    return configuredTheme;
  }

  if (appTheme === "system") {
    const isDark =
      typeof window !== "undefined" && typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-color-scheme: dark)").matches
        : true;
    return isDark ? "dark" : "default";
  }

  return appTheme === "light" ? "default" : "dark";
}

/**
 * Returns true when the resolved Mermaid theme renders light text on a dark surface.
 */
export function isMermaidDarkSurface(
  configuredTheme: MermaidTheme = "auto",
  appTheme: ThemeMode = "dark",
): boolean {
  return resolveMermaidTheme(configuredTheme, appTheme) === "dark";
}

/**
 * Builds the Mermaid configuration object passed to `mermaid.initialize()`.
 * Enforces `securityLevel: "strict"` and `suppressErrorRendering: true`.
 *
 * Mermaid v12 defaults to the `elk` layout engine, which unconditionally overrides
 * every edge's curve to `"rounded"` and ignores `flowchart.curve`. We therefore
 * route `"rounded"` through `"elk"` and explicit curve styles through `"dagre"`.
 */
export function buildMermaidInitConfig(
  options: MermaidTheme | MermaidRenderOptions = "auto",
  appTheme: ThemeMode = "dark",
) {
  const normalized = normalizeRenderOptions(options);
  const theme = resolveMermaidTheme(normalized.theme, appTheme);
  const layout = normalized.flowchartCurve === "rounded" ? "elk" : "dagre";

  return {
    startOnLoad: false,
    theme: theme as "dark" | "default" | "forest" | "neutral" | "base",
    look: normalized.look,
    layout,
    flowchart: {
      curve: normalized.flowchartCurve,
    },
    securityLevel: "strict" as const,
    suppressErrorRendering: true,
    fontFamily: "var(--font-sans)",
  };
}

/**
 * Initialize or re-initialize Mermaid with the designated theme, look, and curve.
 */
export async function applyMermaidConfig(
  options: MermaidTheme | MermaidRenderOptions = "auto",
  appTheme: ThemeMode = "dark",
): Promise<typeof import("mermaid").default> {
  const { default: mermaid } = await import("mermaid");
  mermaid.initialize(buildMermaidInitConfig(options, appTheme));
  return mermaid;
}

let mermaidRenderQueue: Promise<unknown> = Promise.resolve();
let mermaidRenderSeq = 0;

/**
 * Serializes Mermaid initialize + render so concurrent renders or rapid setting
 * switches never overwrite each other's global Mermaid configuration.
 */
export function renderMermaidDiagram(
  code: string,
  options: MermaidTheme | MermaidRenderOptions = "auto",
  appTheme: ThemeMode = "dark",
  prefix = "mermaid",
): Promise<{ svg: string }> {
  const run = async (): Promise<{ svg: string }> => {
    const mermaid = await applyMermaidConfig(options, appTheme);
    const id = `${prefix}-${++mermaidRenderSeq}`;
    const { svg } = await mermaid.render(id, code);
    return { svg };
  };

  const task = mermaidRenderQueue.then(run, run);
  mermaidRenderQueue = task.catch(() => {});
  return task;
}

const MAX_MERMAID_CACHE_ENTRIES = 60;
const mermaidSvgCache = new Map<string, string>();

/**
 * Reads a rendered Mermaid SVG from the in-memory LRU cache (refreshing recency).
 */
export function getCachedMermaidSvg(key: string): string | undefined {
  const hit = mermaidSvgCache.get(key);
  if (hit !== undefined) {
    mermaidSvgCache.delete(key);
    mermaidSvgCache.set(key, hit);
  }
  return hit;
}

/**
 * Stores a rendered Mermaid SVG in the in-memory LRU cache.
 */
export function setCachedMermaidSvg(key: string, svg: string): void {
  if (mermaidSvgCache.has(key)) {
    mermaidSvgCache.delete(key);
  } else if (mermaidSvgCache.size >= MAX_MERMAID_CACHE_ENTRIES) {
    const oldestKey = mermaidSvgCache.keys().next().value;
    if (oldestKey !== undefined) {
      mermaidSvgCache.delete(oldestKey);
    }
  }
  mermaidSvgCache.set(key, svg);
}

/**
 * Clears the in-memory Mermaid SVG cache (exported for tests).
 */
export function clearMermaidSvgCache(): void {
  mermaidSvgCache.clear();
}
