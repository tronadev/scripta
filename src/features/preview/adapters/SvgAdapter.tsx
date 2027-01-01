import React, { useCallback, useEffect, useRef, useState } from "react";
import type { PreviewAdapterProps } from "./types";
import { Code, Maximize2 } from "lucide-react";
import { useEditorStore } from "../../tabs/store";
import { useSettingsStore } from "../../settings/store/settingsStore";
import { useOptionalEditorView } from "../../editor/context/useEditorView";
import { formatBytes } from "../../../core/constants/previewLimits";
import { useVectorPanZoom } from "../hooks/useVectorPanZoom";
import { useVectorExportSettings } from "../hooks/useVectorExportSettings";
import { usePreviewSessionStore } from "../store/previewSessionStore";
import { printCleanSvg } from "../services/vectorExportService";
import {
  SVG_STARTERS,
  formatSvgMarkup,
  minifySvgMarkup,
  validateAndSanitizeSvg,
  type SvgErrorInfo,
  type SvgMetadata,
} from "../services/svgService";
import { PreviewZoomControls } from "../components/PreviewZoomControls";
import { SvgPreviewActions } from "../components/SvgPreviewActions";
import { VectorExportMenu } from "../components/VectorExportMenu";
import { VectorLightboxModal } from "../components/VectorLightboxModal";
import { VectorCanvas } from "../components/VectorCanvas";
import {
  canvasBgToExportBackground,
  type VectorCanvasBackground,
} from "../components/vectorCanvasOptions";
import { EmptyState } from "../../../shared/components/EmptyState";
import { InlineBanner } from "../../../shared/components/InlineBanner";

export const SvgAdapter: React.FC<PreviewAdapterProps> = ({
  tab,
  setHeaderActions,
  setPrintHandler,
}) => {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [svgContent, setSvgContent] = useState("");
  const [metadata, setMetadata] = useState<SvgMetadata | null>(null);
  const [renderError, setRenderError] = useState<SvgErrorInfo | null>(null);
  const hasProcessedOnceRef = useRef(false);

  const updateTabContent = useEditorStore((s) => s.updateTabContent);
  const tabSize = useSettingsStore((s) => s.settings.tabSize) ?? 2;
  const editorViewCtx = useOptionalEditorView();
  const { exportScale, setExportScale } = useVectorExportSettings();

  const initialSession = usePreviewSessionStore.getState().getSession(tab.id);
  const updateSession = usePreviewSessionStore((s) => s.updateSession);

  const [canvasBg, setCanvasBg] = useState<VectorCanvasBackground>(
    initialSession.vectorCanvasBg ?? "dots",
  );
  const [showViewBoxBounds, setShowViewBoxBounds] = useState<boolean>(
    initialSession.svgShowViewBox ?? false,
  );
  const [showWireframe, setShowWireframe] = useState<boolean>(
    initialSession.svgShowWireframe ?? false,
  );
  const exportBackground = canvasBgToExportBackground(canvasBg);

  const rawContent = tab.content || "";
  const isEmpty = rawContent.trim().length === 0;
  const hasValidSvg = Boolean(svgContent);

  // Debounced validation & sanitization — never re-runs on pan/zoom renders.
  // Implements stale-while-error so in-progress edits keep the last valid frame visible.
  useEffect(() => {
    if (isEmpty) {
      hasProcessedOnceRef.current = false;
      return;
    }

    const delayMs = hasProcessedOnceRef.current ? 100 : 0;
    let isCancelled = false;

    const timer = window.setTimeout(() => {
      const result = validateAndSanitizeSvg(rawContent);
      hasProcessedOnceRef.current = true;
      if (isCancelled) return;

      if (result.ok) {
        setSvgContent(result.cleanSvg);
        setMetadata(result.metadata);
        setRenderError(null);
      } else {
        setRenderError(result.error);
      }
    }, delayMs);

    return () => {
      isCancelled = true;
      window.clearTimeout(timer);
    };
  }, [rawContent, isEmpty]);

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

  const handleToggleViewBoxBounds = useCallback(() => {
    setShowViewBoxBounds((prev) => {
      const next = !prev;
      updateSession(tab.id, { svgShowViewBox: next });
      return next;
    });
  }, [tab.id, updateSession]);

  const handleToggleWireframe = useCallback(() => {
    setShowWireframe((prev) => {
      const next = !prev;
      updateSession(tab.id, { svgShowWireframe: next });
      return next;
    });
  }, [tab.id, updateSession]);

  const handleFormat = useCallback(() => {
    if (tab.isLocked || renderError) return;
    const formatted = formatSvgMarkup(rawContent, tabSize);
    if (formatted !== null && formatted !== rawContent) {
      updateTabContent(tab.id, formatted);
    }
  }, [tab.id, tab.isLocked, renderError, rawContent, tabSize, updateTabContent]);

  const handleMinify = useCallback(() => {
    if (tab.isLocked || renderError) return;
    const minified = minifySvgMarkup(rawContent);
    if (minified !== null && minified !== rawContent) {
      updateTabContent(tab.id, minified);
    }
  }, [tab.id, tab.isLocked, renderError, rawContent, updateTabContent]);

  const handleJumpToLine = useCallback(
    (line: number) => {
      const bridge =
        editorViewCtx?.getActiveBridge() ??
        editorViewCtx?.getPaneBridge("primary");
      bridge?.goToLine(line, 1);
    },
    [editorViewCtx],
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
    svgContent,
    active: !isEmpty && hasValidSvg,
    autoFit: true,
    autoFitKey: tab.id,
    initialZoom: initialSession.vectorZoom,
    initialPan: initialSession.vectorPan,
    onTransformChange: handleTransformChange,
  });

  const handleCanvasDoubleClick = useCallback(() => {
    if (Math.abs(zoom - 1) < 0.05) {
      handleFitToView();
    } else {
      handleResetView();
    }
  }, [zoom, handleFitToView, handleResetView]);

  useEffect(() => {
    if (!setPrintHandler) return;
    if (isEmpty || !svgContent) {
      setPrintHandler(null);
      return;
    }
    setPrintHandler(() => printCleanSvg(svgContent, { title: tab.name }));
    return () => setPrintHandler(null);
  }, [setPrintHandler, isEmpty, svgContent, tab.name]);

  const canTransformMarkup = !tab.isLocked && !renderError && hasValidSvg;

  // Inject SVG options, zoom & export controls into unified PreviewPanel header
  useEffect(() => {
    if (isEmpty || !hasValidSvg) {
      setHeaderActions?.(null);
      return;
    }

    setHeaderActions?.(
      <div className="flex items-center gap-1.5 select-none">
        <button
          type="button"
          onClick={() => setIsFullscreen(true)}
          title="Open fullscreen"
          aria-label="Open SVG fullscreen"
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
          svgContent={svgContent}
          baseFileName={tab.name || "image"}
          exportScale={exportScale}
          onChangeExportScale={setExportScale}
          exportBackground={exportBackground}
          showDataUriCopy
        />

        <SvgPreviewActions
          canvasBg={canvasBg}
          showViewBoxBounds={showViewBoxBounds}
          showWireframe={showWireframe}
          canTransformMarkup={canTransformMarkup}
          onChangeCanvasBg={handleChangeCanvasBg}
          onToggleViewBoxBounds={handleToggleViewBoxBounds}
          onToggleWireframe={handleToggleWireframe}
          onFormat={handleFormat}
          onMinify={handleMinify}
        />
      </div>,
    );

    return () => setHeaderActions?.(null);
  }, [
    setHeaderActions,
    isEmpty,
    hasValidSvg,
    canvasBg,
    exportScale,
    setExportScale,
    exportBackground,
    showViewBoxBounds,
    showWireframe,
    canTransformMarkup,
    handleChangeCanvasBg,
    handleToggleViewBoxBounds,
    handleToggleWireframe,
    handleFormat,
    handleMinify,
    zoom,
    setZoom,
    handleFitToView,
    handleResetView,
    svgContent,
    tab.name,
  ]);

  if (isEmpty) {
    return (
      <EmptyState
        icon={<Code className="w-10 h-10 stroke-[1.25]" />}
        title="Empty SVG Document"
        description="Enter valid SVG markup in the editor or insert a starter template to preview vector graphics."
        actions={SVG_STARTERS.map((starter) => (
          <button
            key={starter.label}
            type="button"
            onClick={() => updateTabContent(tab.id, starter.code)}
            className="px-2.5 py-1 rounded border border-[var(--border-color)] bg-[var(--bg-surface)] hover:bg-[var(--bg-tab-hover)] text-[0.6875rem] text-[var(--text-main)] hover:text-[var(--text-highlight)] transition-colors cursor-pointer"
          >
            + {starter.label}
          </button>
        ))}
      />
    );
  }

  if (renderError && !hasValidSvg) {
    return (
      <EmptyState
        tone="danger"
        icon={<Code className="w-10 h-10 stroke-[1.25]" />}
        title="Invalid SVG Markup"
        description="Fix the XML syntax error in the editor to preview this SVG."
        detail={renderError.message}
        actions={
          renderError.line !== null
            ? [
                <button
                  key="jump-error"
                  type="button"
                  onClick={() => handleJumpToLine(renderError.line!)}
                  className="px-2.5 py-1 rounded border border-[var(--border-color)] bg-[var(--bg-surface)] hover:bg-[var(--bg-tab-hover)] text-[0.6875rem] text-[var(--text-main)] hover:text-[var(--text-highlight)] transition-colors cursor-pointer"
                >
                  Jump to line {renderError.line}
                </button>,
              ]
            : undefined
        }
      />
    );
  }

  const inspectorParts: string[] = [];
  if (metadata) {
    if (metadata.width !== null && metadata.height !== null) {
      inspectorParts.push(`${metadata.width} × ${metadata.height}`);
    }
    inspectorParts.push(
      `${metadata.elementCount} ${metadata.elementCount === 1 ? "element" : "elements"}`,
    );
    inspectorParts.push(formatBytes(metadata.byteSize));
  }

  const inspectorPill =
    inspectorParts.length > 0 ? (
      <div
        data-testid="svg-inspector-pill"
        className="px-2 py-0.5 rounded bg-[var(--bg-surface)]/85 border border-[var(--border-subtle)] text-[0.625rem] font-mono text-[var(--text-muted)] backdrop-blur-sm"
      >
        {inspectorParts.join(" • ")}
      </div>
    ) : null;

  return (
    <div className="h-full w-full flex flex-col overflow-hidden relative bg-[var(--bg-preview)]">
      {renderError && (
        <div className="px-3 pt-2.5 shrink-0 z-10">
          <InlineBanner
            variant="error"
            compact
            dismissible={false}
            message={renderError.message}
            action={
              renderError.line !== null ? (
                <button
                  type="button"
                  onClick={() => handleJumpToLine(renderError.line!)}
                  className="px-2 py-0.5 rounded border border-current/40 text-[0.6875rem] font-medium hover:bg-black/10 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Jump to line {renderError.line}
                </button>
              ) : undefined
            }
          />
        </div>
      )}

      <VectorCanvas
        svgContent={svgContent}
        zoom={zoom}
        pan={pan}
        isPanning={isPanning}
        canvasRef={canvasRef}
        svgWrapperRef={svgWrapperRef}
        pointerHandlers={pointerHandlers}
        background={canvasBg}
        paddingClassName="p-8"
        showViewBoxBounds={showViewBoxBounds}
        showWireframe={showWireframe}
        onDoubleClick={handleCanvasDoubleClick}
        bottomLeftSlot={inspectorPill}
      />

      {isFullscreen && (
        <VectorLightboxModal
          svgContent={svgContent}
          baseFileName={tab.name || "image"}
          ariaLabel="SVG fullscreen preview"
          exportScale={exportScale}
          onChangeExportScale={setExportScale}
          showDataUriCopy
          initialCanvasBg={canvasBg}
          onClose={() => setIsFullscreen(false)}
        />
      )}
    </div>
  );
};
