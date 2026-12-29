import React, { useCallback, useEffect, useState } from "react";
import type { PreviewAdapterProps } from "./types";
import DOMPurify from "dompurify";
import { Check, Code, Copy } from "lucide-react";
import { useVectorPanZoom } from "../hooks/useVectorPanZoom";
import { PreviewZoomControls } from "../components/PreviewZoomControls";
import { MermaidExportMenu } from "../components/MermaidExportMenu";
import { EmptyState } from "../../../shared/components/EmptyState";

export const SvgAdapter: React.FC<PreviewAdapterProps> = ({
  tab,
  setHeaderActions,
}) => {
  const [copied, setCopied] = useState(false);

  const rawContent = tab.content || "";
  const hasContent = rawContent.trim().length > 0;
  const cleanSvg = DOMPurify.sanitize(rawContent, {
    USE_PROFILES: { svg: true, svgFilters: true },
  });

  const {
    zoom,
    setZoom,
    pan,
    isPanning,
    canvasRef,
    svgWrapperRef,
    handleFitToView,
    handleResetView,
    pointerHandlers,
  } = useVectorPanZoom({
    svgContent: cleanSvg,
    active: hasContent,
    autoFit: false,
    autoFitKey: tab.id,
  });

  const handleCopySvg = useCallback(async () => {
    if (!cleanSvg) return;
    try {
      await navigator.clipboard.writeText(cleanSvg);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  }, [cleanSvg]);

  // Inject zoom & export controls into unified PreviewPanel header
  useEffect(() => {
    if (!hasContent) {
      setHeaderActions?.(null);
      return;
    }

    setHeaderActions?.(
      <div className="flex items-center gap-1.5 select-none">
        <PreviewZoomControls
          zoom={zoom}
          onZoomChange={setZoom}
          onFit={handleFitToView}
          onReset={handleResetView}
        />

        <div className="h-3.5 w-px bg-[var(--border-subtle)]" />

        <button
          type="button"
          onClick={handleCopySvg}
          className="flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--bg-surface)] hover:bg-[var(--bg-tab-hover)] border border-[var(--border-color)] text-[0.6875rem] text-[var(--text-main)] hover:text-[var(--text-highlight)] transition-colors cursor-pointer"
          title="Copy SVG to Clipboard"
        >
          {copied ? (
            <>
              <Check className="w-3 h-3 text-[var(--accent)]" />
              <span className="hidden sm:inline text-[var(--accent)] font-medium">
                Copied
              </span>
            </>
          ) : (
            <>
              <Copy className="w-3 h-3" />
              <span className="hidden sm:inline">Copy SVG</span>
            </>
          )}
        </button>

        <MermaidExportMenu
          svgContent={cleanSvg}
          baseFileName={tab.name || "image"}
        />
      </div>,
    );

    return () => setHeaderActions?.(null);
  }, [
    setHeaderActions,
    zoom,
    setZoom,
    handleFitToView,
    handleResetView,
    handleCopySvg,
    copied,
    cleanSvg,
    tab.name,
    hasContent,
  ]);

  if (!hasContent) {
    return (
      <EmptyState
        icon={<Code className="w-10 h-10 stroke-[1.25]" />}
        title="Empty SVG Document"
        description="Enter valid SVG markup in the editor to preview vector graphics."
      />
    );
  }

  return (
    <div className="h-full w-full flex flex-col overflow-hidden relative bg-[var(--bg-preview)]">
      <div
        ref={canvasRef}
        {...pointerHandlers}
        className={`flex-1 w-full h-full overflow-hidden flex items-center justify-center bg-canvas-dots select-none touch-none ${
          isPanning ? "cursor-grabbing" : "cursor-grab"
        }`}
      >
        <div
          ref={svgWrapperRef}
          className="shrink-0 transition-transform duration-75 ease-out flex items-center justify-center p-8"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: "center center",
          }}
          dangerouslySetInnerHTML={{ __html: cleanSvg }}
        />
      </div>

      <div className="pointer-events-none absolute bottom-2 right-3 text-[0.625rem] text-[var(--text-muted)] opacity-60 select-none">
        Drag to pan • Scroll or Pinch to zoom
      </div>
    </div>
  );
};
