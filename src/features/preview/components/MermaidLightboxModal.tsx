import React, { useCallback, useEffect, useState } from "react";
import { Check, Copy, X } from "lucide-react";
import { useVectorPanZoom } from "../hooks/useVectorPanZoom";
import { PreviewZoomControls } from "./PreviewZoomControls";
import { MermaidExportMenu } from "./MermaidExportMenu";

interface MermaidLightboxModalProps {
  svgContent: string;
  baseFileName: string;
  onClose: () => void;
}

export const MermaidLightboxModal: React.FC<MermaidLightboxModalProps> = ({
  svgContent,
  baseFileName,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);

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
    svgContent,
    active: true,
    autoFitKey: baseFileName,
  });

  const handleCopySvg = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(svgContent);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  }, [svgContent]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Mermaid diagram fullscreen preview"
      className="fixed inset-0 z-50 flex flex-col bg-[var(--bg-preview)]"
    >
      {/* Header bar */}
      <div className="shrink-0 h-10 px-3 flex items-center justify-between gap-2 bg-[var(--bg-toolbar)] border-b border-[var(--border-color)] select-none">
        <span className="text-xs font-medium text-[var(--text-main)] truncate">
          {baseFileName}
        </span>

        <div className="flex items-center gap-1.5">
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
            svgContent={svgContent}
            baseFileName={baseFileName}
          />

          <div className="h-3.5 w-px bg-[var(--border-subtle)]" />

          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-highlight)] hover:bg-[var(--bg-tab-hover)] transition-colors cursor-pointer"
            title="Close fullscreen (Esc)"
            aria-label="Close fullscreen preview"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Interactive Pan & Zoom Canvas */}
      <div
        ref={canvasRef}
        {...pointerHandlers}
        className={`flex-1 w-full h-full overflow-hidden flex items-center justify-center bg-canvas-dots select-none touch-none relative ${
          isPanning ? "cursor-grabbing" : "cursor-grab"
        }`}
      >
        <div
          ref={svgWrapperRef}
          className="shrink-0 transition-transform duration-75 ease-out flex items-center justify-center p-6"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: "center center",
          }}
          dangerouslySetInnerHTML={{ __html: svgContent }}
        />

        <div className="pointer-events-none absolute bottom-2 right-3 text-[0.625rem] text-[var(--text-muted)] opacity-60 select-none">
          Drag to pan • Scroll or Pinch to zoom • Esc to close
        </div>
      </div>
    </div>
  );
};
