import React, { useCallback, useEffect, useState } from "react";
import type { PreviewAdapterProps } from "./types";
import DOMPurify from "dompurify";
import { Code, Maximize2, Palette } from "lucide-react";
import { DropdownMenu } from "../../../shared/components/DropdownMenu";
import { useVectorPanZoom } from "../hooks/useVectorPanZoom";
import { usePreviewSessionStore } from "../store/previewSessionStore";
import { printCleanSvg } from "../services/vectorExportService";
import { PreviewZoomControls } from "../components/PreviewZoomControls";
import { VectorExportMenu } from "../components/VectorExportMenu";
import { VectorLightboxModal } from "../components/VectorLightboxModal";
import { VectorCanvas } from "../components/VectorCanvas";
import {
  VECTOR_CANVAS_BG_OPTIONS,
  type VectorCanvasBackground,
} from "../components/vectorCanvasOptions";
import { EmptyState } from "../../../shared/components/EmptyState";

export const SvgAdapter: React.FC<PreviewAdapterProps> = ({
  tab,
  setHeaderActions,
  setPrintHandler,
}) => {
  const [isFullscreen, setIsFullscreen] = useState(false);

  const initialSession = usePreviewSessionStore.getState().getSession(tab.id);
  const updateSession = usePreviewSessionStore((s) => s.updateSession);
  const [canvasBg, setCanvasBg] = useState<VectorCanvasBackground>(
    initialSession.vectorCanvasBg ?? "dots",
  );

  const rawContent = tab.content || "";
  const hasContent = rawContent.trim().length > 0;
  const cleanSvg = DOMPurify.sanitize(rawContent, {
    USE_PROFILES: { svg: true, svgFilters: true },
  });

  const handleTransformChange = useCallback(
    (nextZoom: number, nextPan: { x: number; y: number }) => {
      updateSession(tab.id, { vectorZoom: nextZoom, vectorPan: nextPan });
    },
    [tab.id, updateSession],
  );

  const handleChangeCanvasBg = useCallback(
    (nextBg: VectorCanvasBackground) => {
      setCanvasBg(nextBg);
      updateSession(tab.id, { vectorCanvasBg: nextBg });
    },
    [tab.id, updateSession],
  );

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
    initialZoom: initialSession.vectorZoom,
    initialPan: initialSession.vectorPan,
    onTransformChange: handleTransformChange,
  });

  useEffect(() => {
    if (!setPrintHandler) return;
    if (!hasContent || !cleanSvg) {
      setPrintHandler(null);
      return;
    }
    setPrintHandler(() => printCleanSvg(cleanSvg));
    return () => setPrintHandler(null);
  }, [setPrintHandler, hasContent, cleanSvg]);

  // Inject zoom, background, fullscreen & export controls into unified PreviewPanel header
  useEffect(() => {
    if (!hasContent) {
      setHeaderActions?.(null);
      return;
    }

    setHeaderActions?.(
      <div className="flex items-center gap-1.5 select-none">
        <DropdownMenu
          align="right"
          trigger={
            <button
              type="button"
              className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-highlight)] hover:bg-[var(--bg-surface-elevated)] transition-colors cursor-pointer"
              title="Canvas background"
              aria-label="Canvas background"
            >
              <Palette className="w-3.5 h-3.5" />
            </button>
          }
        >
          {VECTOR_CANVAS_BG_OPTIONS.map((opt) => (
            <DropdownMenu.Item
              key={opt.value}
              label={opt.label}
              checked={canvasBg === opt.value}
              onSelect={() => handleChangeCanvasBg(opt.value)}
            />
          ))}
        </DropdownMenu>

        <button
          type="button"
          onClick={() => setIsFullscreen(true)}
          title="Open fullscreen"
          aria-label="Open diagram fullscreen"
          className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-highlight)] hover:bg-[var(--bg-surface-elevated)] transition-colors cursor-pointer"
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>

        <div className="h-3.5 w-px bg-[var(--border-subtle)]" />

        <PreviewZoomControls
          zoom={zoom}
          onZoomChange={setZoom}
          onFit={handleFitToView}
          onReset={handleResetView}
        />

        <div className="h-3.5 w-px bg-[var(--border-subtle)]" />

        <VectorExportMenu
          svgContent={cleanSvg}
          baseFileName={tab.name || "image"}
          defaultBackgroundOverride="transparent"
        />
      </div>,
    );

    return () => setHeaderActions?.(null);
  }, [
    setHeaderActions,
    canvasBg,
    handleChangeCanvasBg,
    zoom,
    setZoom,
    handleFitToView,
    handleResetView,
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
      <VectorCanvas
        svgContent={cleanSvg}
        zoom={zoom}
        pan={pan}
        isPanning={isPanning}
        canvasRef={canvasRef}
        svgWrapperRef={svgWrapperRef}
        pointerHandlers={pointerHandlers}
        background={canvasBg}
        paddingClassName="p-8"
      />

      {isFullscreen && (
        <VectorLightboxModal
          svgContent={cleanSvg}
          baseFileName={tab.name || "image"}
          ariaLabel="SVG fullscreen preview"
          defaultBackgroundOverride="transparent"
          initialCanvasBg={canvasBg}
          onClose={() => setIsFullscreen(false)}
        />
      )}
    </div>
  );
};
