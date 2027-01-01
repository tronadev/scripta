import React from "react";
import DOMPurify from "dompurify";
import { Maximize2 } from "lucide-react";
import { createRoot, type Root } from "react-dom/client";
import type {
  MermaidFlowchartCurve,
  MermaidLook,
  MermaidTheme,
  TabIconTheme,
  ThemeMode,
  VectorExportBackground,
  VectorExportScale,
} from "../../../core/types/file.types";
import {
  buildMermaidCacheKey,
  isMermaidDarkSurface,
  renderMermaidDiagram,
  resolveMermaidErrorTarget,
  type MermaidErrorTarget,
} from "./mermaidRenderService";
import { VectorExportMenu } from "../components/VectorExportMenu";
import { MermaidErrorBanner } from "../components/MermaidErrorBanner";
import {
  formatCodeLanguageLabel,
  highlightCodeElement,
} from "./markdownCodeHighlight";
import { fileTreeEnhancer } from "./fileTreeRenderer";

export interface ExpandedDiagram {
  svgContent: string;
  baseFileName: string;
  kind: "mermaid" | "svg";
  isDarkSurface?: boolean;
  exportScale?: VectorExportScale;
  exportBackground?: VectorExportBackground;
  showDataUriCopy?: boolean;
}

export interface MarkdownEnhancerContext {
  container: HTMLElement;
  tabName?: string;
  mermaidTheme: MermaidTheme;
  mermaidLook?: MermaidLook;
  mermaidFlowchartCurve?: MermaidFlowchartCurve;
  vectorExportScale?: VectorExportScale;
  onChangeExportScale?: (scale: VectorExportScale) => void;
  tabIconTheme?: TabIconTheme;
  effectiveAppTheme: ThemeMode;
  exportRoots: Map<HTMLElement, Root>;
  onExpandDiagram: (diagram: ExpandedDiagram) => void;
  onJumpToLine?: (line: number) => void;
  isCancelled: () => boolean;
}

export type MarkdownBlockEnhancer = (
  ctx: MarkdownEnhancerContext,
) => void | Promise<void>;

const MAX_MERMAID_CACHE_ENTRIES = 60;
const mermaidSvgCache = new Map<string, string>();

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

function getSourceLine(el: Element): number {
  const raw = el.getAttribute("data-source-line");
  const parsed = raw ? Number.parseInt(raw, 10) : NaN;
  return Number.isFinite(parsed) && parsed >= 1 ? parsed : 0;
}

function renderVectorToolbar(
  root: Root,
  svg: string,
  baseFileName: string,
  onExpandDiagram: (diagram: ExpandedDiagram) => void,
  options: {
    kind: "mermaid" | "svg";
    isDarkSurface?: boolean;
    exportScale?: VectorExportScale;
    onChangeExportScale?: (scale: VectorExportScale) => void;
    exportBackground?: VectorExportBackground;
    showDataUriCopy?: boolean;
  },
): void {
  root.render(
    React.createElement(
      "div",
      { className: "flex items-center gap-1" },
      React.createElement(
        "button",
        {
          type: "button",
          onClick: () =>
            onExpandDiagram({
              svgContent: svg,
              baseFileName,
              kind: options.kind,
              isDarkSurface: options.isDarkSurface,
              exportScale: options.exportScale,
              exportBackground: options.exportBackground,
              showDataUriCopy: options.showDataUriCopy,
            }),
          className:
            "flex items-center justify-center p-1 rounded bg-[var(--bg-surface)] hover:bg-[var(--bg-tab-hover)] border border-[var(--border-color)] text-[var(--text-main)] hover:text-[var(--text-highlight)] transition-colors cursor-pointer",
          title: "Open fullscreen",
          "aria-label": "Open diagram fullscreen",
        },
        React.createElement(Maximize2, { className: "w-3.5 h-3.5" }),
      ),
      React.createElement(VectorExportMenu, {
        svgContent: svg,
        baseFileName,
        isDarkSurface: options.isDarkSurface,
        exportScale: options.exportScale,
        onChangeExportScale: options.onChangeExportScale,
        exportBackground: options.exportBackground,
        showDataUriCopy: options.showDataUriCopy,
      }),
    ),
  );
}

function mountVectorWrapper(
  ctx: MarkdownEnhancerContext,
  svgMarkup: string,
  baseFileName: string,
  replaceTarget: Element,
  options: {
    kind: "mermaid" | "svg";
    mermaidCode?: string;
    isDarkSurface?: boolean;
    exportScale?: VectorExportScale;
    onChangeExportScale?: (scale: VectorExportScale) => void;
    exportBackground?: VectorExportBackground;
    showDataUriCopy?: boolean;
  },
): void {
  const wrapper = document.createElement("div");
  if (options.mermaidCode !== undefined) {
    wrapper.dataset.mermaidBlock = "true";
    wrapper.dataset.mermaidCode = options.mermaidCode;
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
  renderVectorToolbar(root, svgMarkup, baseFileName, ctx.onExpandDiagram, options);
}

function mountMermaidErrorBanner(
  ctx: MarkdownEnhancerContext,
  anchorEl: Element,
  errorTarget: MermaidErrorTarget,
): void {
  const existing = anchorEl.parentElement?.querySelector<HTMLElement>(
    `[data-mermaid-error-for="${anchorEl.getAttribute("data-source-line") || "0"}"]`,
  );
  const host = existing ?? document.createElement("div");
  host.dataset.mermaidError = "true";
  host.dataset.mermaidErrorFor = anchorEl.getAttribute("data-source-line") || "0";
  host.dataset.noPrint = "true";
  host.className = "my-2";

  if (!existing) {
    anchorEl.before(host);
  }

  let root = ctx.exportRoots.get(host);
  if (!root) {
    root = createRoot(host);
    ctx.exportRoots.set(host, root);
  }
  root.render(
    React.createElement(MermaidErrorBanner, {
      message: errorTarget.message,
      documentLine: errorTarget.documentLine,
      onJumpToLine: ctx.onJumpToLine,
    }),
  );
}

function clearMermaidErrorBanner(
  ctx: MarkdownEnhancerContext,
  anchorEl: Element,
): void {
  const key = anchorEl.getAttribute("data-source-line") || "0";
  const existing = anchorEl.parentElement?.querySelector<HTMLElement>(
    `[data-mermaid-error-for="${key}"]`,
  );
  if (!existing) return;
  const root = ctx.exportRoots.get(existing);
  if (root) {
    ctx.exportRoots.delete(existing);
    queueMicrotask(() => root.unmount());
  }
  existing.remove();
}

/**
 * Enhances fenced `svg` blocks and standalone inline `<svg>` elements with
 * fullscreen lightbox and raster/vector export toolbars (reusing `VectorExportMenu`).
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
    mountVectorWrapper(ctx, cleanSvg, baseFileName, codeEl.parentElement, {
      kind: "svg",
      exportScale: ctx.vectorExportScale,
      onChangeExportScale: ctx.onChangeExportScale,
      exportBackground: "transparent",
      showDataUriCopy: true,
    });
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
    mountVectorWrapper(ctx, serialized, baseFileName, svgEl, {
      kind: "svg",
      exportScale: ctx.vectorExportScale,
      onChangeExportScale: ctx.onChangeExportScale,
      exportBackground: "transparent",
      showDataUriCopy: true,
    });
  });
};

/**
 * Renders fenced `mermaid` code blocks (and updates existing wrappers on
 * theme/look/curve changes) reusing `mermaidRenderService`, `VectorExportMenu`,
 * and `MermaidErrorBanner` so zero Mermaid logic is duplicated.
 */
export const mermaidEnhancer: MarkdownBlockEnhancer = async (ctx) => {
  const {
    container,
    tabName,
    mermaidTheme,
    mermaidLook = "classic",
    mermaidFlowchartCurve = "basis",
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

  const renderOptions = {
    theme: mermaidTheme,
    look: mermaidLook,
    flowchartCurve: mermaidFlowchartCurve,
  };
  const isDarkSurface = isMermaidDarkSurface(mermaidTheme, effectiveAppTheme);

  for (let idx = 0; idx < targets.length; idx++) {
    if (isCancelled()) return;
    const target = targets[idx];
    const isExistingWrapper = target.dataset.mermaidBlock === "true";
    const anchorEl = isExistingWrapper ? target : target.parentElement;
    if (!anchorEl) continue;

    const code = isExistingWrapper
      ? target.dataset.mermaidCode || ""
      : target.textContent || "";

    if (!code.trim()) continue;

    try {
      const cacheKey = buildMermaidCacheKey(
        code,
        renderOptions,
        effectiveAppTheme,
      );
      let svg = getCachedMermaidSvg(cacheKey);
      if (!svg) {
        const result = await renderMermaidDiagram(
          code,
          renderOptions,
          effectiveAppTheme,
          `mermaid-block-${idx}`,
        );
        svg = result.svg;
        setCachedMermaidSvg(cacheKey, svg);
      }

      if (isCancelled() || !target.isConnected) return;

      clearMermaidErrorBanner(ctx, anchorEl);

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
          renderVectorToolbar(root, svg, diagramBaseName, onExpandDiagram, {
            kind: "mermaid",
            isDarkSurface,
            exportScale: ctx.vectorExportScale,
            onChangeExportScale: ctx.onChangeExportScale,
            exportBackground: "auto",
          });
        }
      } else {
        mountVectorWrapper(ctx, svg, diagramBaseName, anchorEl, {
          kind: "mermaid",
          mermaidCode: code,
          isDarkSurface,
          exportScale: ctx.vectorExportScale,
          onChangeExportScale: ctx.onChangeExportScale,
          exportBackground: "auto",
        });
      }
    } catch (err: unknown) {
      if (isCancelled() || !anchorEl.isConnected) return;
      const errorTarget = resolveMermaidErrorTarget(
        err,
        getSourceLine(anchorEl),
      );
      mountMermaidErrorBanner(ctx, anchorEl, errorTarget);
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
    langBadge.textContent = formatCodeLanguageLabel(lang);
    header.appendChild(langBadge);

    if (codeEl.dataset.highlighted !== "true") {
      highlightCodeElement(codeEl, lang);
    }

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
  fileTreeEnhancer,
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
