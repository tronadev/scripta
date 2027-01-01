import React from "react";
import { Maximize2 } from "lucide-react";
import type { VectorExportScale } from "../../../../core/types/file.types";
import { VectorExportMenu } from "../VectorExportMenu";
import type { ExpandedDiagram } from "./types";

export interface MarkdownSvgBlockProps {
  svg: string;
  origin: "fenced" | "inline";
  blockIndex: number;
  tabName?: string;
  sourceLine: number;
  exportScale?: VectorExportScale;
  onChangeExportScale?: (scale: VectorExportScale) => void;
  onExpandDiagram: (diagram: ExpandedDiagram) => void;
}

/**
 * Memoized SVG preview block (fenced `svg` or standalone inline `<svg>`)
 * with fullscreen lightbox and export toolbar.
 */
export const MarkdownSvgBlock: React.FC<MarkdownSvgBlockProps> = React.memo(
  ({
    svg,
    origin,
    blockIndex,
    tabName,
    sourceLine,
    exportScale,
    onChangeExportScale,
    onExpandDiagram,
  }) => {
    const suffix = origin === "inline" ? `inline-svg-${blockIndex}` : `svg-${blockIndex}`;
    const baseFileName = tabName ? `${tabName}-${suffix}` : suffix;

    return (
      <div
        className="my-4 py-2 relative group flex flex-col items-center overflow-x-auto"
        data-vector-block="true"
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
                  svgContent: svg,
                  baseFileName,
                  kind: "svg",
                  exportScale,
                  exportBackground: "transparent",
                  showDataUriCopy: true,
                })
              }
              className="flex items-center justify-center p-1 rounded bg-[var(--bg-surface)] hover:bg-[var(--bg-tab-hover)] border border-[var(--border-color)] text-[var(--text-main)] hover:text-[var(--text-highlight)] transition-colors cursor-pointer"
              title="Open fullscreen"
              aria-label="Open diagram fullscreen"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
            <VectorExportMenu
              svgContent={svg}
              baseFileName={baseFileName}
              exportScale={exportScale}
              onChangeExportScale={onChangeExportScale}
              exportBackground="transparent"
              showDataUriCopy={true}
            />
          </div>
        </div>
        <div
          data-mermaid-diagram="true"
          className="w-full flex justify-center"
          dangerouslySetInnerHTML={{ __html: svg }}
        />
      </div>
    );
  },
);

MarkdownSvgBlock.displayName = "MarkdownSvgBlock";
