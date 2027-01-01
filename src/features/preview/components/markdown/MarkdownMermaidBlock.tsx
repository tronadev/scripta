import React, { useEffect, useMemo, useState } from "react";
import { Maximize2 } from "lucide-react";
import type {
  MermaidFlowchartCurve,
  MermaidLook,
  MermaidTheme,
  ThemeMode,
  VectorExportScale,
} from "../../../../core/types/file.types";
import {
  buildMermaidCacheKey,
  getCachedMermaidSvg,
  isMermaidDarkSurface,
  renderMermaidDiagram,
  resolveMermaidErrorTarget,
  setCachedMermaidSvg,
  type MermaidErrorTarget,
} from "../../services/mermaidRenderService";
import { VectorExportMenu } from "../VectorExportMenu";
import { MermaidErrorBanner } from "../MermaidErrorBanner";
import type { ExpandedDiagram } from "./types";

export interface MarkdownMermaidBlockProps {
  code: string;
  blockIndex: number;
  tabName?: string;
  sourceLine: number;
  mermaidTheme: MermaidTheme;
  mermaidLook: MermaidLook;
  mermaidFlowchartCurve: MermaidFlowchartCurve;
  effectiveAppTheme: ThemeMode;
  exportScale?: VectorExportScale;
  onChangeExportScale?: (scale: VectorExportScale) => void;
  onExpandDiagram: (diagram: ExpandedDiagram) => void;
  onJumpToLine?: (line: number) => void;
}

/**
 * Memoized Mermaid diagram block that reads the LRU SVG cache synchronously
 * on render (zero flash/collapse) and preserves the last valid SVG while a new
 * diagram revision is rendering asynchronously.
 */
export const MarkdownMermaidBlock: React.FC<MarkdownMermaidBlockProps> =
  React.memo(
    ({
      code,
      blockIndex,
      tabName,
      sourceLine,
      mermaidTheme,
      mermaidLook,
      mermaidFlowchartCurve,
      effectiveAppTheme,
      exportScale,
      onChangeExportScale,
      onExpandDiagram,
      onJumpToLine,
    }) => {
      const renderOptions = useMemo(
        () => ({
          theme: mermaidTheme,
          look: mermaidLook,
          flowchartCurve: mermaidFlowchartCurve,
        }),
        [mermaidTheme, mermaidLook, mermaidFlowchartCurve],
      );

      const cacheKey = useMemo(
        () => buildMermaidCacheKey(code, renderOptions, effectiveAppTheme),
        [code, renderOptions, effectiveAppTheme],
      );

      const cachedSvg = getCachedMermaidSvg(cacheKey);
      const [asyncState, setAsyncState] = useState<{
        key: string;
        svg: string;
      } | null>(null);
      const [asyncError, setAsyncError] = useState<{
        key: string;
        target: MermaidErrorTarget;
      } | null>(null);

      useEffect(() => {
        if (!code.trim() || cachedSvg) return;

        let isCancelled = false;
        void renderMermaidDiagram(
          code,
          renderOptions,
          effectiveAppTheme,
          `mermaid-block-${blockIndex}`,
        )
          .then((result) => {
            if (isCancelled) return;
            setCachedMermaidSvg(cacheKey, result.svg);
            setAsyncState({ key: cacheKey, svg: result.svg });
            setAsyncError((prev) => (prev?.key === cacheKey ? null : prev));
          })
          .catch((err: unknown) => {
            if (isCancelled) return;
            const errorTarget = resolveMermaidErrorTarget(err, sourceLine);
            setAsyncError({ key: cacheKey, target: errorTarget });
          });

        return () => {
          isCancelled = true;
        };
      }, [
        code,
        cachedSvg,
        cacheKey,
        renderOptions,
        effectiveAppTheme,
        blockIndex,
        sourceLine,
      ]);

      const activeSvg = cachedSvg ?? asyncState?.svg ?? null;
      const activeError =
        !cachedSvg && asyncError?.key === cacheKey ? asyncError.target : null;
      const isDarkSurface = isMermaidDarkSurface(mermaidTheme, effectiveAppTheme);
      const baseFileName = tabName
        ? `${tabName}-diagram-${blockIndex}`
        : `diagram-${blockIndex}`;

      return (
        <>
          {activeError && (
            <div className="my-2" data-mermaid-error="true" data-no-print="true">
              <MermaidErrorBanner
                message={activeError.message}
                documentLine={activeError.documentLine}
                onJumpToLine={onJumpToLine}
              />
            </div>
          )}
          {activeSvg ? (
            <div
              className="my-4 py-2 relative group flex flex-col items-center overflow-x-auto"
              data-mermaid-block="true"
              data-mermaid-code={code}
              data-source-line={sourceLine}
            >
              <div
                data-mermaid-toolbar="true"
                data-no-print="true"
                className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity z-10"
              >
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      onExpandDiagram({
                        svgContent: activeSvg,
                        baseFileName,
                        kind: "mermaid",
                        isDarkSurface,
                        exportScale,
                        exportBackground: "auto",
                      })
                    }
                    className="flex items-center justify-center p-1 rounded bg-[var(--bg-surface)] hover:bg-[var(--bg-tab-hover)] border border-[var(--border-color)] text-[var(--text-main)] hover:text-[var(--text-highlight)] transition-colors cursor-pointer"
                    title="Open fullscreen"
                    aria-label="Open diagram fullscreen"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                  </button>
                  <VectorExportMenu
                    svgContent={activeSvg}
                    baseFileName={baseFileName}
                    isDarkSurface={isDarkSurface}
                    exportScale={exportScale}
                    onChangeExportScale={onChangeExportScale}
                    exportBackground="auto"
                  />
                </div>
              </div>
              <div
                data-mermaid-diagram="true"
                className="w-full flex justify-center"
                dangerouslySetInnerHTML={{ __html: activeSvg }}
              />
            </div>
          ) : (
            <pre data-source-line={sourceLine}>
              <code className="language-mermaid">{code}</code>
            </pre>
          )}
        </>
      );
    },
  );

MarkdownMermaidBlock.displayName = "MarkdownMermaidBlock";
