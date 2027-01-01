import React from "react";
import type {
  MermaidFlowchartCurve,
  MermaidLook,
  MermaidTheme,
  TabIconTheme,
  ThemeMode,
  VectorExportScale,
} from "../../../../core/types/file.types";
import type { MarkdownBlock } from "../../services/markdownPipeline";
import { MarkdownHtmlBlock } from "./MarkdownHtmlBlock";
import { MarkdownCodeBlock } from "./MarkdownCodeBlock";
import { MarkdownFileTreeBlock } from "./MarkdownFileTreeBlock";
import { MarkdownSvgBlock } from "./MarkdownSvgBlock";
import { MarkdownMermaidBlock } from "./MarkdownMermaidBlock";
import type { ExpandedDiagram } from "./types";

export interface MarkdownBlockRendererProps {
  blocks: readonly MarkdownBlock[];
  tabName?: string;
  mermaidTheme: MermaidTheme;
  mermaidLook: MermaidLook;
  mermaidFlowchartCurve: MermaidFlowchartCurve;
  effectiveAppTheme: ThemeMode;
  tabIconTheme: TabIconTheme;
  exportScale?: VectorExportScale;
  onChangeExportScale?: (scale: VectorExportScale) => void;
  onExpandDiagram: (diagram: ExpandedDiagram) => void;
  onJumpToLine?: (line: number) => void;
}

/**
 * Dispatches reconciled `MarkdownBlock` entries to memoized React block components.
 */
export const MarkdownBlockRenderer: React.FC<MarkdownBlockRendererProps> = ({
  blocks,
  tabName,
  mermaidTheme,
  mermaidLook,
  mermaidFlowchartCurve,
  effectiveAppTheme,
  tabIconTheme,
  exportScale,
  onChangeExportScale,
  onExpandDiagram,
  onJumpToLine,
}) => {
  return (
    <>
      {blocks.map((block) => {
        switch (block.kind) {
          case "html":
            return <MarkdownHtmlBlock key={block.id} html={block.html} />;
          case "code":
            return (
              <MarkdownCodeBlock
                key={block.id}
                lang={block.lang}
                code={block.code}
                sourceLine={block.sourceLine}
              />
            );
          case "file-tree":
            return (
              <MarkdownFileTreeBlock
                key={block.id}
                lang={block.lang}
                rawText={block.rawText}
                parsed={block.parsed}
                sourceLine={block.sourceLine}
                tabIconTheme={tabIconTheme}
              />
            );
          case "svg":
            return (
              <MarkdownSvgBlock
                key={block.id}
                svg={block.svg}
                origin={block.origin}
                blockIndex={block.blockIndex}
                tabName={tabName}
                sourceLine={block.sourceLine}
                exportScale={exportScale}
                onChangeExportScale={onChangeExportScale}
                onExpandDiagram={onExpandDiagram}
              />
            );
          case "mermaid":
            return (
              <MarkdownMermaidBlock
                key={block.id}
                code={block.code}
                blockIndex={block.blockIndex}
                tabName={tabName}
                sourceLine={block.sourceLine}
                mermaidTheme={mermaidTheme}
                mermaidLook={mermaidLook}
                mermaidFlowchartCurve={mermaidFlowchartCurve}
                effectiveAppTheme={effectiveAppTheme}
                exportScale={exportScale}
                onChangeExportScale={onChangeExportScale}
                onExpandDiagram={onExpandDiagram}
                onJumpToLine={onJumpToLine}
              />
            );
        }
      })}
    </>
  );
};
