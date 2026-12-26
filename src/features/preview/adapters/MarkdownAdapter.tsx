import React, { useEffect, useState, useRef } from "react";
import type { PreviewAdapterProps } from "./types";
import { marked } from "marked";
import DOMPurify from "dompurify";
import { FileText } from "lucide-react";
import { createRoot, type Root } from "react-dom/client";
import { useSettingsStore } from "../../settings/store/settingsStore";
import { renderMermaidDiagram } from "../services/mermaidExportService";
import { useSystemPrefersDark } from "../hooks/useSystemPrefersDark";
import { MermaidExportMenu } from "../components/MermaidExportMenu";
import { EmptyState } from "../../../shared/components/EmptyState";
import { InlineBanner } from "../../../shared/components/InlineBanner";

export const MarkdownAdapter: React.FC<PreviewAdapterProps> = ({ tab }) => {
  const [renderedHtml, setRenderedHtml] = useState<string>("");
  const [hasRenderError, setHasRenderError] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const exportRootsRef = useRef<Map<HTMLElement, Root>>(new Map());
  const mermaidTheme = useSettingsStore((s) => s.settings.mermaidTheme) ?? "auto";
  const appTheme = useSettingsStore((s) => s.settings.theme);
  const systemPrefersDark = useSystemPrefersDark();
  const effectiveAppTheme =
    appTheme === "system" ? (systemPrefersDark ? "dark" : "light") : appTheme;

  // Unmount any imperatively mounted MermaidExportMenu React roots on unmount
  useEffect(() => {
    const roots = exportRootsRef.current;
    return () => {
      roots.forEach((root) => root.unmount());
      roots.clear();
    };
  }, []);

  useEffect(() => {
    let isCancelled = false;

    async function parseMarkdown() {
      setHasRenderError(null);
      try {
        const rawHtml = await marked.parse(tab.content || "");
        const sanitized = DOMPurify.sanitize(rawHtml);
        if (!isCancelled) setRenderedHtml(sanitized);
      } catch (e: unknown) {
        if (!isCancelled)
          setHasRenderError(
            e instanceof Error ? e.message : "Markdown parse error",
          );
      }
    }

    parseMarkdown();
    return () => {
      isCancelled = true;
    };
  }, [tab.content]);

  // Render embedded mermaid code blocks and re-render existing blocks on theme changes
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // Clean up React roots belonging to wrappers detached by a Markdown re-render
    exportRootsRef.current.forEach((root, wrapper) => {
      if (!wrapper.isConnected) {
        root.unmount();
        exportRootsRef.current.delete(wrapper);
      }
    });

    const targets = Array.from(
      container.querySelectorAll<HTMLElement>(
        'pre code.language-mermaid, [data-mermaid-block="true"]',
      ),
    );
    if (targets.length === 0) return;

    let isCancelled = false;

    void (async () => {
      for (let idx = 0; idx < targets.length; idx++) {
        if (isCancelled) return;
        const target = targets[idx];
        const isExistingWrapper = target.dataset.mermaidBlock === "true";
        const code = isExistingWrapper
          ? target.dataset.mermaidCode || ""
          : target.textContent || "";

        if (!code.trim()) continue;

        try {
          const { svg } = await renderMermaidDiagram(
            code,
            mermaidTheme,
            effectiveAppTheme,
            `mermaid-block-${idx}`,
          );
          if (isCancelled || !target.isConnected) return;

          const diagramBaseName = tab.name
            ? `${tab.name}-diagram-${idx + 1}`
            : `diagram-${idx + 1}`;

          if (isExistingWrapper) {
            const diagramContainer = target.querySelector<HTMLElement>(
              '[data-mermaid-diagram="true"]',
            );
            const toolbar = target.querySelector<HTMLElement>(
              '[data-mermaid-toolbar="true"]',
            );
            if (diagramContainer) {
              diagramContainer.innerHTML = svg;
            }
            if (toolbar) {
              let root = exportRootsRef.current.get(target);
              if (!root) {
                root = createRoot(toolbar);
                exportRootsRef.current.set(target, root);
              }
              root.render(
                <MermaidExportMenu
                  svgContent={svg}
                  baseFileName={diagramBaseName}
                />,
              );
            }
          } else {
            const parent = target.parentElement;
            if (!parent) continue;

            const wrapper = document.createElement("div");
            wrapper.dataset.mermaidBlock = "true";
            wrapper.dataset.mermaidCode = code;
            wrapper.className =
              "my-4 relative group rounded-lg border border-[var(--border-color)] bg-[var(--bg-statusbar)] p-4 flex flex-col items-center overflow-x-auto";

            const toolbar = document.createElement("div");
            toolbar.dataset.mermaidToolbar = "true";
            toolbar.className =
              "absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity z-10";
            wrapper.appendChild(toolbar);

            const diagramContainer = document.createElement("div");
            diagramContainer.dataset.mermaidDiagram = "true";
            diagramContainer.className = "w-full flex justify-center";
            diagramContainer.innerHTML = svg;
            wrapper.appendChild(diagramContainer);

            parent.replaceWith(wrapper);

            const root = createRoot(toolbar);
            exportRootsRef.current.set(wrapper, root);
            root.render(
              <MermaidExportMenu
                svgContent={svg}
                baseFileName={diagramBaseName}
              />,
            );
          }
        } catch {
          // Keep plain code block or last valid rendered diagram on error
        }
      }
    })();

    return () => {
      isCancelled = true;
    };
  }, [renderedHtml, mermaidTheme, effectiveAppTheme, tab.name]);

  if (!(tab.content || "").trim()) {
    return (
      <EmptyState
        icon={<FileText className="w-10 h-10 stroke-[1.25]" />}
        title="Empty Markdown Document"
        description="Start writing Markdown, tables, or fenced Mermaid blocks to see the formatted preview."
      />
    );
  }

  return (
    <div className="h-full w-full overflow-auto p-6 relative">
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
        className="markdown-preview prose prose-sm dark:prose-invert max-w-none break-words"
        dangerouslySetInnerHTML={{ __html: renderedHtml }}
      />
    </div>
  );
};
