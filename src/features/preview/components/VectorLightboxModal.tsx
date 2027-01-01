import React, { useEffect, useState } from "react";
import { Palette, X } from "lucide-react";
import type { VectorExportScale } from "../../../core/types/file.types";
import { DropdownMenu } from "../../../shared/components/DropdownMenu";
import { useVectorPanZoom } from "../hooks/useVectorPanZoom";
import { CanvasBackgroundMenuItems } from "./CanvasBackgroundMenu";
import { PreviewZoomControls } from "./PreviewZoomControls";
import { VectorExportMenu } from "./VectorExportMenu";
import { VectorCanvas } from "./VectorCanvas";
import {
  canvasBgToExportBackground,
  type VectorCanvasBackground,
} from "./vectorCanvasOptions";

interface VectorLightboxModalProps {
  svgContent: string;
  baseFileName: string;
  onClose: () => void;
  ariaLabel?: string;
  isDarkSurface?: boolean;
  exportScale?: VectorExportScale;
  onChangeExportScale?: (scale: VectorExportScale) => void;
  showDataUriCopy?: boolean;
  initialCanvasBg?: VectorCanvasBackground;
}

export const VectorLightboxModal: React.FC<VectorLightboxModalProps> = ({
  svgContent,
  baseFileName,
  onClose,
  ariaLabel = "Vector diagram fullscreen preview",
  isDarkSurface = false,
  exportScale = 2,
  onChangeExportScale,
  showDataUriCopy = false,
  initialCanvasBg = "dots",
}) => {
  const [canvasBg, setCanvasBg] =
    useState<VectorCanvasBackground>(initialCanvasBg);
  const exportBackground = canvasBgToExportBackground(canvasBg);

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
      aria-label={ariaLabel}
      className="fixed inset-0 z-50 flex flex-col bg-[var(--bg-preview)]"
    >
      {/* Header bar */}
      <div className="shrink-0 h-10 px-3 flex items-center justify-between gap-2 bg-[var(--bg-toolbar)] border-b border-[var(--border-color)] select-none">
        <span className="text-xs font-medium text-[var(--text-main)] truncate">
          {baseFileName}
        </span>

        <div className="flex items-center gap-1.5">
          <DropdownMenu
            align="right"
            trigger={
              <button
                type="button"
                className="flex items-center gap-1 px-1.5 py-1 rounded text-[var(--text-muted)] hover:text-[var(--text-highlight)] hover:bg-[var(--bg-tab-hover)] transition-colors cursor-pointer"
                title="Canvas background"
                aria-label="Canvas background"
              >
                <Palette className="w-3.5 h-3.5" />
              </button>
            }
          >
            <CanvasBackgroundMenuItems
              value={canvasBg}
              onChange={setCanvasBg}
            />
          </DropdownMenu>

          <PreviewZoomControls
            zoom={zoom}
            onZoomChange={setZoom}
            onFit={handleFitToView}
            onReset={handleResetView}
          />

          <div className="h-3.5 w-px bg-[var(--border-subtle)]" />

          <VectorExportMenu
            svgContent={svgContent}
            baseFileName={baseFileName}
            isDarkSurface={isDarkSurface}
            exportScale={exportScale}
            onChangeExportScale={onChangeExportScale}
            exportBackground={exportBackground}
            showDataUriCopy={showDataUriCopy}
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

      <VectorCanvas
        svgContent={svgContent}
        zoom={zoom}
        pan={pan}
        isPanning={isPanning}
        canvasRef={canvasRef}
        svgWrapperRef={svgWrapperRef}
        pointerHandlers={pointerHandlers}
        background={canvasBg}
        hintText="Drag to pan • Scroll or Pinch to zoom • Esc to close"
      />
    </div>
  );
};
