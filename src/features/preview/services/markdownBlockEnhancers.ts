import React from "react";
import DOMPurify from "dompurify";
import { Maximize2 } from "lucide-react";
import { createRoot, type Root } from "react-dom/client";
import type { MermaidTheme, ThemeMode } from "../../../core/types/file.types";
import { renderMermaidDiagram } from "./mermaidExportService";
import { MermaidExportMenu } from "../components/MermaidExportMenu";

export interface ExpandedDiagram {
  svgContent: string;
  baseFileName: string;
}

export interface MarkdownEnhancerContext {
  container: HTMLElement;
  tabName?: string;
  mermaidTheme: MermaidTheme;
  effectiveAppTheme: ThemeMode;
  exportRoots: Map<HTMLElement, Root>;
  onExpandDiagram: (diagram: ExpandedDiagram) => void;
  isCancelled: () => boolean;
}

export type MarkdownBlockEnhancer = (
  ctx: MarkdownEnhancerContext,
) => void | Promise<void>;

const MAX_MERMAID_CACHE_ENTRIES = 60;
const mermaidSvgCache = new Map<string, string>();

function makeMermaidCacheKey(
  code: string,
  mermaidTheme: MermaidTheme,
  effectiveAppTheme: ThemeMode,
): string {
  return `${effectiveAppTheme}::${mermaidTheme}::${code}`;
}

function getCachedMermaidSvg(key: string): string | undefined {
  const hit = mermaidSvgCache.get(key);
  if (hit !== undefined) {
    // Refresh LRU order
    mermaidSvgCache.delete(key);
    mermaidSvgCache.set(key, hit);
  }
  return hit;
}

function setCachedMermaidSvg(key: string, svg: string): void {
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

function preserveSourceLine(from: Element, to: HTMLElement): void {
  const line = from.getAttribute("data-source-line");
  if (line) {
    to.setAttribute("data-source-line", line);
  }
}

function renderVectorToolbar(
  root: Root,
  svg: string,
  baseFileName: string,
  onExpandDiagram: (diagram: ExpandedDiagram) => void,
): void {
  root.render(
    React.createElement(
      "div",
      { className: "flex items-center gap-1" },
      React.createElement(
        "button",
        {
          type: "button",
          onClick: () => onExpandDiagram({ svgContent: svg, baseFileName }),
          className:
            "flex items-center justify-center p-1 rounded bg-[var(--bg-surface)] hover:bg-[var(--bg-tab-hover)] border border-[var(--border-color)] text-[var(--text-main)] hover:text-[var(--text-highlight)] transition-colors cursor-pointer",
          title: "Open fullscreen",
          "aria-label": "Open diagram fullscreen",
        },
        React.createElement(Maximize2, { className: "w-3.5 h-3.5" }),
      ),
      React.createElement(MermaidExportMenu, { svgContent: svg, baseFileName }),
    ),
  );
}

function mountVectorWrapper(
  ctx: MarkdownEnhancerContext,
  svgMarkup: string,
  baseFileName: string,
  replaceTarget: Element,
  extraData?: { mermaidCode?: string },
): void {
  const wrapper = document.createElement("div");
  if (extraData?.mermaidCode !== undefined) {
    wrapper.dataset.mermaidBlock = "true";
    wrapper.dataset.mermaidCode = extraData.mermaidCode;
  } else {
    wrapper.dataset.vectorBlock = "true";
  }
  preserveSourceLine(replaceTarget, wrapper);
  wrapper.className =
    "my-4 py-2 relative group flex flex-col items-center overflow-x-auto";

  const toolbar = document.createElement("div");
  toolbar.dataset.mermaidToolbar = "true";
  toolbar.dataset.noPrint = "true";
  toolbar.className =
    "absolute top-1 right-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity z-10";
  wrapper.appendChild(toolbar);

  const diagramContainer = document.createElement("div");
  diagramContainer.dataset.mermaidDiagram = "true";
  diagramContainer.className = "w-full flex justify-center";
  diagramContainer.innerHTML = svgMarkup;
  wrapper.appendChild(diagramContainer);

  replaceTarget.replaceWith(wrapper);

  const root = createRoot(toolbar);
  ctx.exportRoots.set(wrapper, root);
  renderVectorToolbar(root, svgMarkup, baseFileName, ctx.onExpandDiagram);
}

/**
 * Enhances fenced `svg` blocks and standalone inline `<svg>` elements with
 * fullscreen lightbox and raster/vector export toolbars.
 */
export const svgEnhancer: MarkdownBlockEnhancer = (ctx) => {
  const { container, tabName } = ctx;

  const svgCodeTargets = Array.from(
    container.querySelectorAll<HTMLElement>("pre code.language-svg"),
  );
  svgCodeTargets.forEach((codeEl, idx) => {
    const rawSvg = codeEl.textContent || "";
    if (!rawSvg.trim() || !codeEl.parentElement) return;
    const cleanSvg = DOMPurify.sanitize(rawSvg, {
      USE_PROFILES: { svg: true, svgFilters: true },
    });
    if (!cleanSvg.includes("<svg")) return;
    const baseFileName = tabName ? `${tabName}-svg-${idx + 1}` : `svg-${idx + 1}`;
    mountVectorWrapper(ctx, cleanSvg, baseFileName, codeEl.parentElement);
  });

  const inlineSvgTargets = Array.from(
    container.querySelectorAll<SVGSVGElement>("svg"),
  ).filter(
    (svgEl) =>
      !svgEl.closest('[data-mermaid-block="true"]') &&
      !svgEl.closest('[data-vector-block="true"]') &&
      !svgEl.closest('[data-mermaid-toolbar="true"]'),
  );
  inlineSvgTargets.forEach((svgEl, idx) => {
    const serialized = svgEl.outerHTML;
    const baseFileName = tabName
      ? `${tabName}-inline-svg-${idx + 1}`
      : `inline-svg-${idx + 1}`;
    mountVectorWrapper(ctx, serialized, baseFileName, svgEl);
  });
};

/**
 * Renders fenced `mermaid` code blocks (and updates existing wrappers on theme
 * changes) using an LRU SVG cache to eliminate flicker during typing.
 */
export const mermaidEnhancer: MarkdownBlockEnhancer = async (ctx) => {
  const {
    container,
    tabName,
    mermaidTheme,
    effectiveAppTheme,
    exportRoots,
    onExpandDiagram,
    isCancelled,
  } = ctx;

  const targets = Array.from(
    container.querySelectorAll<HTMLElement>(
      'pre code.language-mermaid, [data-mermaid-block="true"]',
    ),
  );
  if (targets.length === 0) return;

  for (let idx = 0; idx < targets.length; idx++) {
    if (isCancelled()) return;
    const target = targets[idx];
    const isExistingWrapper = target.dataset.mermaidBlock === "true";
    const code = isExistingWrapper
      ? target.dataset.mermaidCode || ""
      : target.textContent || "";

    if (!code.trim()) continue;

    try {
      const cacheKey = makeMermaidCacheKey(
        code,
        mermaidTheme,
        effectiveAppTheme,
      );
      let svg = getCachedMermaidSvg(cacheKey);
      if (!svg) {
        const result = await renderMermaidDiagram(
          code,
          mermaidTheme,
          effectiveAppTheme,
          `mermaid-block-${idx}`,
        );
        svg = result.svg;
        setCachedMermaidSvg(cacheKey, svg);
      }

      if (isCancelled() || !target.isConnected) return;

      const diagramBaseName = tabName
        ? `${tabName}-diagram-${idx + 1}`
        : `diagram-${idx + 1}`;

      if (isExistingWrapper) {
        const diagramContainer = target.querySelector<HTMLElement>(
          '[data-mermaid-diagram="true"]',
        );
        const toolbar = target.querySelector<HTMLElement>(
          '[data-mermaid-toolbar="true"]',
        );
        if (diagramContainer && diagramContainer.innerHTML !== svg) {
          diagramContainer.innerHTML = svg;
        }
        if (toolbar) {
          let root = exportRoots.get(target);
          if (!root) {
            root = createRoot(toolbar);
            exportRoots.set(target, root);
          }
          renderVectorToolbar(root, svg, diagramBaseName, onExpandDiagram);
        }
      } else {
        const parent = target.parentElement;
        if (!parent) continue;
        mountVectorWrapper(ctx, svg, diagramBaseName, parent, {
          mermaidCode: code,
        });
      }
    } catch {
      // Keep plain code block or last valid rendered diagram on error
    }
  }
};

/**
 * Wraps regular fenced code blocks with a slim header displaying the language
 * badge and a Copy button (excluded from print output).
 */
export const codeBlockEnhancer: MarkdownBlockEnhancer = (ctx) => {
  const preElements = Array.from(
    ctx.container.querySelectorAll<HTMLElement>("pre"),
  );

  for (const pre of preElements) {
    if (pre.closest(".md-code-block")) continue;
    const codeEl = pre.querySelector<HTMLElement>("code");
    if (!codeEl) continue;

    const langMatch = /\blanguage-([a-zA-Z0-9_+#-]+)\b/.exec(
      codeEl.className || "",
    );
    const lang = langMatch ? langMatch[1].toLowerCase() : "";
    if (lang === "mermaid" || lang === "svg") continue;

    const wrapper = document.createElement("div");
    wrapper.className = "md-code-block";
    preserveSourceLine(pre, wrapper);

    const header = document.createElement("div");
    header.className = "md-code-header";
    header.setAttribute("data-no-print", "true");

    const langBadge = document.createElement("span");
    langBadge.textContent = lang || "text";
    header.appendChild(langBadge);

    const copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.className = "md-copy-btn";
    copyBtn.textContent = "Copy";
    copyBtn.setAttribute("aria-label", "Copy code block");

    let resetTimer: number | null = null;
    copyBtn.addEventListener("click", () => {
      const text = (codeEl.textContent ?? "").replace(/\n$/, "");
      if (navigator.clipboard?.writeText) {
        void navigator.clipboard.writeText(text).then(() => {
          copyBtn.textContent = "Copied";
          copyBtn.dataset.copied = "true";
          if (resetTimer !== null) window.clearTimeout(resetTimer);
          resetTimer = window.setTimeout(() => {
            copyBtn.textContent = "Copy";
            delete copyBtn.dataset.copied;
            resetTimer = null;
          }, 1500);
        });
      }
    });

    header.appendChild(copyBtn);
    pre.replaceWith(wrapper);
    wrapper.appendChild(header);
    wrapper.appendChild(pre);
  }
};

export const DEFAULT_MARKDOWN_ENHANCERS: readonly MarkdownBlockEnhancer[] = [
  svgEnhancer,
  mermaidEnhancer,
  codeBlockEnhancer,
];

/**
 * Unmounts React roots belonging to detached DOM wrappers.
 */
export function cleanupDetachedExportRoots(
  exportRoots: Map<HTMLElement, Root>,
): void {
  exportRoots.forEach((root, wrapper) => {
    if (!wrapper.isConnected) {
      exportRoots.delete(wrapper);
      queueMicrotask(() => root.unmount());
    }
  });
}

/**
 * Runs all registered block enhancers in order (OCP-friendly).
 */
export async function applyMarkdownEnhancers(
  ctx: MarkdownEnhancerContext,
  enhancers: readonly MarkdownBlockEnhancer[] = DEFAULT_MARKDOWN_ENHANCERS,
): Promise<void> {
  cleanupDetachedExportRoots(ctx.exportRoots);
  for (const enhancer of enhancers) {
    if (ctx.isCancelled()) return;
    await enhancer(ctx);
  }
}
