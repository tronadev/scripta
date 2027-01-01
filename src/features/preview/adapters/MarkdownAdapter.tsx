import React, { useEffect, useState, useRef, useCallback, useMemo } from "react";
import type { PreviewAdapterProps } from "./types";
import { FileText } from "lucide-react";
import { useSettingsStore } from "../../settings/store/settingsStore";
import { useEditorStore } from "../../tabs/store";
import { useMermaidRenderSettings } from "../hooks/useMermaidRenderSettings";
import { useVectorExportSettings } from "../hooks/useVectorExportSettings";
import { useMarkdownScrollSync } from "../hooks/useMarkdownScrollSync";
import { VectorLightboxModal } from "../components/VectorLightboxModal";
import { MarkdownPreviewActions } from "../components/MarkdownPreviewActions";
import { MarkdownBlockRenderer } from "../components/markdown/MarkdownBlockRenderer";
import type { ExpandedDiagram } from "../components/markdown/types";
import { EmptyState } from "../../../shared/components/EmptyState";
import { InlineBanner } from "../../../shared/components/InlineBanner";
import {
  renderMarkdownBlocks,
  type MarkdownBlock,
  type MarkdownHeadingItem,
} from "../services/markdownPipeline";
import {
  createBlockIdGenerator,
  reconcileBlockKeys,
} from "../services/markdownBlockReconciler";
import { exportMarkdownAsHtml } from "../services/markdownExportService";
import { printLiveElement } from "../../../core/utils/printUtils";
import { toggleTaskCheckboxText } from "../../editor/services/markdownCommands";
import "../styles/markdownPreview.css";

export const MarkdownAdapter: React.FC<PreviewAdapterProps> = ({
  tab,
  setHeaderActions,
  setPrintHandler,
}) => {
  const [blocks, setBlocks] = useState<MarkdownBlock[]>([]);
  const [headings, setHeadings] = useState<MarkdownHeadingItem[]>([]);
  const [hasRenderError, setHasRenderError] = useState<string | null>(null);
  const [expandedDiagram, setExpandedDiagram] =
    useState<ExpandedDiagram | null>(null);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const prevBlocksRef = useRef<MarkdownBlock[]>([]);
  const nextIdRef = useRef<() => string>(createBlockIdGenerator("md-blk"));
  const prevTabIdRef = useRef<string>(tab.id);

  const {
    mermaidTheme,
    mermaidLook,
    mermaidFlowchartCurve,
    effectiveAppTheme,
  } = useMermaidRenderSettings();
  const { exportScale, setExportScale } = useVectorExportSettings();
  const syncMode =
    useSettingsStore((s) => s.settings.markdownScrollSync) ?? "bidirectional";
  const clickToJump =
    useSettingsStore((s) => s.settings.markdownClickToJump) ?? true;
  const readingWidth =
    useSettingsStore((s) => s.settings.markdownMaxWidth) ?? "readable";
  const mathEnabled =
    useSettingsStore((s) => s.settings.markdownMathEnabled) ?? true;
  const breaks = useSettingsStore((s) => s.settings.markdownBreaks) ?? false;
  const interactiveCheckboxes =
    useSettingsStore((s) => s.settings.markdownInteractiveCheckboxes) ?? true;
  const tabIconTheme =
    useSettingsStore((s) => s.settings.tabIconTheme) ?? "vibrant";
  const updateSettings = useSettingsStore((s) => s.updateSettings);
  const updateTabContent = useEditorStore((s) => s.updateTabContent);

  const canToggleCheckboxes = interactiveCheckboxes && !tab.isLocked;

  // Compile Markdown into reconciled typed blocks for fine-grained React updates
  useEffect(() => {
    let isCancelled = false;

    async function compile() {
      setHasRenderError(null);
      try {
        const result = await renderMarkdownBlocks(tab.content || "", {
          mathEnabled,
          breaks,
          interactiveCheckboxes: canToggleCheckboxes,
        });
        if (!isCancelled) {
          const isNewTab = prevTabIdRef.current !== tab.id;
          if (isNewTab) {
            prevTabIdRef.current = tab.id;
            prevBlocksRef.current = [];
          }
          const reconciled = reconcileBlockKeys(
            prevBlocksRef.current,
            result.blocks,
            nextIdRef.current,
          );
          prevBlocksRef.current = reconciled;
          setBlocks(reconciled);
          setHeadings(result.headings);
        }
      } catch (e: unknown) {
        if (!isCancelled) {
          setHasRenderError(
            e instanceof Error ? e.message : "Markdown parse error",
          );
        }
      }
    }

    void compile();
    return () => {
      isCancelled = true;
    };
  }, [tab.id, tab.content, mathEnabled, breaks, canToggleCheckboxes]);

  // Lightweight version token that only changes when rendered block identities or content change
  const renderVersion = useMemo(
    () => blocks.map((b) => `${b.id}:${b.fingerprint}`).join("|"),
    [blocks],
  );

  const { handlePreviewDoubleClick, scrollToHeading, getBridge } =
    useMarkdownScrollSync({
      scrollContainerRef,
      contentRef: containerRef,
      syncMode,
      clickToJump,
      renderVersion,
    });

  const handleJumpToLine = useCallback(
    (line: number) => {
      getBridge()?.goToLine(line, 1);
    },
    [getBridge],
  );

  const handleToggleSync = useCallback(() => {
    updateSettings({
      markdownScrollSync: syncMode === "off" ? "bidirectional" : "off",
    });
  }, [syncMode, updateSettings]);

  const handleExportHtml = useCallback(() => {
    const html = containerRef.current?.innerHTML || "";
    exportMarkdownAsHtml(html, tab.name);
  }, [tab.name]);

  // Register Preview header actions (Outline TOC, Sync toggle, Export HTML)
  useEffect(() => {
    if (!setHeaderActions) return;
    setHeaderActions(
      <MarkdownPreviewActions
        headings={headings}
        syncMode={syncMode}
        onToggleSync={handleToggleSync}
        onSelectHeading={scrollToHeading}
        onExportHtml={handleExportHtml}
      />,
    );
    return () => setHeaderActions(null);
  }, [
    setHeaderActions,
    headings,
    syncMode,
    handleToggleSync,
    scrollToHeading,
    handleExportHtml,
  ]);

  // Register async print handler that prints the clean .markdown-preview node directly
  // and auto-switches `auto` Mermaid diagrams to Light theme when printing from Dark Mode.
  useEffect(() => {
    if (!setPrintHandler) return;
    if (!(tab.content || "").trim()) {
      setPrintHandler(null);
      return;
    }

    setPrintHandler(async () => {
      const sourceEl = containerRef.current;
      if (!sourceEl) return;

      const clone = sourceEl.cloneNode(true) as HTMLElement;
      const mermaidBlocks = Array.from(
        clone.querySelectorAll<HTMLElement>('[data-mermaid-block="true"]'),
      );

      if (mermaidBlocks.length > 0 && effectiveAppTheme === "dark") {
        if (mermaidTheme === "auto") {
          const {
            buildMermaidCacheKey,
            getCachedMermaidSvg,
            renderMermaidDiagram,
            setCachedMermaidSvg,
          } = await import("../services/mermaidRenderService");

          const lightOptions = {
            theme: "default" as const,
            look: mermaidLook,
            flowchartCurve: mermaidFlowchartCurve,
          };

          await Promise.all(
            mermaidBlocks.map(async (block, idx) => {
              const code = block.getAttribute("data-mermaid-code") ?? "";
              if (!code.trim()) return;
              const diagramHost = block.querySelector<HTMLElement>(
                '[data-mermaid-diagram="true"]',
              );
              if (!diagramHost) return;

              const cacheKey = buildMermaidCacheKey(
                code,
                lightOptions,
                "light",
              );
              const cached = getCachedMermaidSvg(cacheKey);
              if (cached) {
                diagramHost.innerHTML = cached;
                return;
              }

              try {
                const { svg } = await renderMermaidDiagram(
                  code,
                  lightOptions,
                  "light",
                  `mermaid-print-${idx}`,
                );
                setCachedMermaidSvg(cacheKey, svg);
                diagramHost.innerHTML = svg;
              } catch {
                // Keep legible dark card behind the original SVG if light re-render fails
                block.setAttribute("data-mermaid-dark-print", "true");
              }
            }),
          );
        } else if (mermaidTheme === "dark") {
          for (const block of mermaidBlocks) {
            block.setAttribute("data-mermaid-dark-print", "true");
          }
        }
      }

      printLiveElement(clone, { title: tab.name });
    });

    return () => setPrintHandler(null);
  }, [
    setPrintHandler,
    tab.content,
    tab.name,
    effectiveAppTheme,
    mermaidTheme,
    mermaidLook,
    mermaidFlowchartCurve,
  ]);

  // Handle internal `#anchor` links cleanly without mutating window.location.hash
  const handleContainerClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest<HTMLAnchorElement>("a[href]");
      if (!anchor) return;
      const href = anchor.getAttribute("href") || "";
      if (!href.startsWith("#") || href.length <= 1) return;

      e.preventDefault();
      const id = decodeURIComponent(href.slice(1));
      const rootEl = containerRef.current;
      const safeId =
        typeof CSS !== "undefined" && typeof CSS.escape === "function"
          ? CSS.escape(id)
          : id;
      const headingEl = rootEl?.querySelector<HTMLElement>(`#${safeId}`);
      if (headingEl) {
        headingEl.scrollIntoView({ behavior: "smooth", block: "start" });
        headingEl.classList.remove("md-sync-highlight");
        void headingEl.offsetWidth;
        headingEl.classList.add("md-sync-highlight");
      }
    },
    [],
  );

  // Two-way interactive task list checkboxes via native DOM `change` listener
  // (React's synthetic `onChange` does not track raw inputs inside `MarkdownHtmlBlock`).
  useEffect(() => {
    const container = containerRef.current;
    if (!container || !canToggleCheckboxes) return;

    const handleChange = (e: Event) => {
      const target = e.target as HTMLInputElement | null;
      if (!target || target.tagName !== "INPUT" || target.type !== "checkbox") {
        return;
      }
      const listItem = target.closest<HTMLElement>("li[data-source-line]");
      if (!listItem) return;

      const lineNum = Number.parseInt(
        listItem.getAttribute("data-source-line") || "",
        10,
      );
      if (!Number.isFinite(lineNum) || lineNum < 1) return;

      const lines = (tab.content || "").split(/\r?\n/);
      if (lineNum > lines.length) return;

      const nextLine = toggleTaskCheckboxText(lines[lineNum - 1]);
      const bridge = getBridge();
      if (bridge && bridge.replaceLine(lineNum, nextLine)) {
        return;
      }

      // Fallback when editor pane is hidden (e.g. preview-only mode)
      const eol = tab.lineEnding === "CRLF" ? "\r\n" : "\n";
      lines[lineNum - 1] = nextLine;
      updateTabContent(tab.id, lines.join(eol));
    };

    container.addEventListener("change", handleChange);
    return () => container.removeEventListener("change", handleChange);
  }, [
    canToggleCheckboxes,
    renderVersion,
    tab.content,
    tab.id,
    tab.lineEnding,
    getBridge,
    updateTabContent,
  ]);

  if (!(tab.content || "").trim()) {
    return (
      <EmptyState
        icon={<FileText className="w-10 h-10 stroke-[1.25]" />}
        title="Empty Markdown Document"
        description="Start writing Markdown, tables, math equations, or fenced Mermaid blocks to see the formatted preview."
      />
    );
  }

  return (
    <div
      ref={scrollContainerRef}
      onDoubleClick={handlePreviewDoubleClick}
      className="h-full w-full overflow-auto p-6 relative"
    >
      {hasRenderError && (
        <InlineBanner
          variant="error"
          compact
          dismissible={false}
          message={hasRenderError}
          className="mb-4"
        />
      )}
      <div
        ref={containerRef}
        data-reading-width={readingWidth}
        onClick={handleContainerClick}
        className="markdown-preview prose prose-sm dark:prose-invert break-words"
      >
        <MarkdownBlockRenderer
          blocks={blocks}
          tabName={tab.name}
          mermaidTheme={mermaidTheme}
          mermaidLook={mermaidLook}
          mermaidFlowchartCurve={mermaidFlowchartCurve}
          effectiveAppTheme={effectiveAppTheme}
          tabIconTheme={tabIconTheme}
          exportScale={exportScale}
          onChangeExportScale={setExportScale}
          onExpandDiagram={setExpandedDiagram}
          onJumpToLine={handleJumpToLine}
        />
      </div>
      {expandedDiagram && (
        <VectorLightboxModal
          svgContent={expandedDiagram.svgContent}
          baseFileName={expandedDiagram.baseFileName}
          ariaLabel={
            expandedDiagram.kind === "svg"
              ? "SVG fullscreen preview"
              : "Mermaid diagram fullscreen preview"
          }
          isDarkSurface={expandedDiagram.isDarkSurface}
          exportScale={expandedDiagram.exportScale ?? exportScale}
          onChangeExportScale={setExportScale}
          showDataUriCopy={expandedDiagram.showDataUriCopy}
          onClose={() => setExpandedDiagram(null)}
        />
      )}
    </div>
  );
};
