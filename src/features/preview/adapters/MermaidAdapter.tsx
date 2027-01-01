import React, { useEffect, useState, useCallback, useRef } from "react";
import type { PreviewAdapterProps } from "./types";
import type {
  MermaidFlowchartCurve,
  MermaidLook,
  MermaidTheme,
} from "../../../core/types/file.types";
import { Maximize2, Workflow } from "lucide-react";
import { useEditorStore } from "../../tabs/store";
import { useSettingsStore } from "../../settings/store/settingsStore";
import { useOptionalEditorView } from "../../editor/context/useEditorView";
import {
  buildMermaidCacheKey,
  getCachedMermaidSvg,
  MERMAID_STARTERS,
  renderMermaidDiagram,
  resolveMermaidErrorTarget,
  setCachedMermaidSvg,
  type MermaidErrorTarget,
} from "../services/mermaidRenderService";
import { printCleanSvg } from "../services/vectorExportService";
import { useMermaidRenderSettings } from "../hooks/useMermaidRenderSettings";
import { useVectorExportSettings } from "../hooks/useVectorExportSettings";
import { useVectorPanZoom } from "../hooks/useVectorPanZoom";
import { usePreviewSessionStore } from "../store/previewSessionStore";
import { MermaidPreviewActions } from "../components/MermaidPreviewActions";
import { MermaidErrorBanner } from "../components/MermaidErrorBanner";
import { VectorExportMenu } from "../components/VectorExportMenu";
import { VectorLightboxModal } from "../components/VectorLightboxModal";
import { VectorCanvas } from "../components/VectorCanvas";
import {
  canvasBgToExportBackground,
  type VectorCanvasBackground,
} from "../components/vectorCanvasOptions";
import { PreviewZoomControls } from "../components/PreviewZoomControls";
import { EmptyState } from "../../../shared/components/EmptyState";

export const MermaidAdapter: React.FC<PreviewAdapterProps> = ({
  tab,
  setHeaderActions,
  setPrintHandler,
}) => {
  const [svgContent, setSvgContent] = useState<string>("");
  const [renderError, setRenderError] = useState<MermaidErrorTarget | null>(
    null,
  );
  const [isFullscreen, setIsFullscreen] = useState(false);

  const {
    mermaidTheme,
    mermaidLook,
    mermaidFlowchartCurve,
    effectiveAppTheme,
    isDarkSurface,
    renderOptions,
    optionsSignature,
  } = useMermaidRenderSettings();

  const lastRenderedContentRef = useRef<string | null>(null);
  const updateSettings = useSettingsStore((s) => s.updateSettings);
  const { exportScale, setExportScale } = useVectorExportSettings();
  const updateTabContent = useEditorStore((s) => s.updateTabContent);
  const editorViewCtx = useOptionalEditorView();

  const initialSession = usePreviewSessionStore.getState().getSession(tab.id);
  const updateSession = usePreviewSessionStore((s) => s.updateSession);
  const [canvasBg, setCanvasBg] = useState<VectorCanvasBackground>(
    initialSession.vectorCanvasBg ?? "dots",
  );
  const exportBackground = canvasBgToExportBackground(canvasBg);

  const rawContent = tab.content || "";
  const isEmpty = !rawContent.trim();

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
    active: !isEmpty && Boolean(svgContent),
    autoFitKey: tab.id,
    initialZoom: initialSession.vectorZoom,
    initialPan: initialSession.vectorPan,
    onTransformChange: handleTransformChange,
  });

  // Register clean print handler without interactive pan/zoom transforms.
  // Auto-theme diagrams re-render in Light ("default") when printing from Dark Mode;
  // explicitly dark-themed diagrams keep a legible dark card surface.
  useEffect(() => {
    if (!setPrintHandler) return;
    if (!svgContent) {
      setPrintHandler(null);
      return;
    }
    setPrintHandler(async () => {
      if (mermaidTheme === "auto" && effectiveAppTheme === "dark") {
        const lightOptions = {
          ...renderOptions,
          theme: "default" as const,
        };
        const cacheKey = buildMermaidCacheKey(
          rawContent,
          lightOptions,
          "light",
        );
        const cached = getCachedMermaidSvg(cacheKey);
        if (cached) {
          printCleanSvg(cached, { title: tab.name });
          return;
        }
        try {
          const { svg: lightSvg } = await renderMermaidDiagram(
            rawContent,
            lightOptions,
            "light",
            "mermaid-print",
          );
          setCachedMermaidSvg(cacheKey, lightSvg);
          printCleanSvg(lightSvg, { title: tab.name });
          return;
        } catch {
          printCleanSvg(svgContent, { title: tab.name, darkSurface: true });
          return;
        }
      }

      printCleanSvg(svgContent, {
        title: tab.name,
        darkSurface: mermaidTheme === "dark",
      });
    });
    return () => setPrintHandler(null);
  }, [
    setPrintHandler,
    svgContent,
    mermaidTheme,
    effectiveAppTheme,
    renderOptions,
    rawContent,
    tab.name,
  ]);

  // Render immediately on config change, debounced on content edits (stale-while-error)
  useEffect(() => {
    if (isEmpty) {
      return;
    }

    let isCancelled = false;
    const isConfigOnlyChange = lastRenderedContentRef.current === rawContent;
    const delayMs = isConfigOnlyChange ? 0 : 250;

    const timer = setTimeout(() => {
      void (async () => {
        try {
          const { svg } = await renderMermaidDiagram(
            rawContent,
            renderOptions,
            effectiveAppTheme,
            "mermaid-standalone",
          );
          lastRenderedContentRef.current = rawContent;
          if (!isCancelled) {
            setSvgContent(svg);
            setRenderError(null);
          }
        } catch (e: unknown) {
          lastRenderedContentRef.current = rawContent;
          if (!isCancelled) {
            setRenderError(resolveMermaidErrorTarget(e, 0));
          }
        }
      })();
    }, delayMs);

    return () => {
      isCancelled = true;
      clearTimeout(timer);
    };
  }, [rawContent, isEmpty, renderOptions, effectiveAppTheme, optionsSignature]);

  // Inject header controls into unified PreviewPanel bar
  useEffect(() => {
    if (isEmpty || !svgContent) {
      setHeaderActions?.(null);
      return;
    }

    setHeaderActions?.(
      <div className="flex items-center gap-1.5 select-none">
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
          svgContent={svgContent}
          baseFileName={tab.name || "diagram"}
          isDarkSurface={isDarkSurface}
          exportScale={exportScale}
          onChangeExportScale={setExportScale}
          exportBackground={exportBackground}
        />

        <MermaidPreviewActions
          mermaidTheme={mermaidTheme}
          mermaidLook={mermaidLook}
          mermaidFlowchartCurve={mermaidFlowchartCurve}
          canvasBg={canvasBg}
          onChangeTheme={(theme: MermaidTheme) =>
            updateSettings({ mermaidTheme: theme })
          }
          onChangeLook={(look: MermaidLook) =>
            updateSettings({ mermaidLook: look })
          }
          onChangeCurve={(curve: MermaidFlowchartCurve) =>
            updateSettings({ mermaidFlowchartCurve: curve })
          }
          onChangeCanvasBg={handleChangeCanvasBg}
        />
      </div>,
    );

    return () => setHeaderActions?.(null);
  }, [
    isEmpty,
    svgContent,
    setHeaderActions,
    mermaidTheme,
    mermaidLook,
    mermaidFlowchartCurve,
    canvasBg,
    isDarkSurface,
    exportScale,
    setExportScale,
    exportBackground,
    updateSettings,
    handleChangeCanvasBg,
    zoom,
    setZoom,
    handleFitToView,
    handleResetView,
    tab.name,
  ]);

  if (isEmpty) {
    return (
      <EmptyState
        icon={<Workflow className="w-10 h-10 stroke-[1.25]" />}
        title="Empty Mermaid Diagram"
        description="Write Mermaid syntax in the editor or insert a starter template to preview your diagram."
        actions={MERMAID_STARTERS.map((starter) => (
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

  if (renderError && !svgContent) {
    return (
      <EmptyState
        tone="danger"
        icon={<Workflow className="w-10 h-10 stroke-[1.25]" />}
        title="Invalid Mermaid Syntax"
        description="Fix the syntax error in the editor to render the diagram."
        detail={renderError.message}
        actions={
          renderError.documentLine !== null
            ? [
                <button
                  key="jump-error"
                  type="button"
                  onClick={() => handleJumpToLine(renderError.documentLine!)}
                  className="px-2.5 py-1 rounded border border-[var(--border-color)] bg-[var(--bg-surface)] hover:bg-[var(--bg-tab-hover)] text-[0.6875rem] text-[var(--text-main)] hover:text-[var(--text-highlight)] transition-colors cursor-pointer"
                >
                  Jump to line {renderError.documentLine}
                </button>,
              ]
            : undefined
        }
      />
    );
  }

  return (
    <div className="h-full w-full flex flex-col overflow-hidden relative bg-[var(--bg-preview)]">
      {renderError && (
        <div className="px-3 pt-2.5 shrink-0 z-10">
          <MermaidErrorBanner
            message={renderError.message}
            documentLine={renderError.documentLine}
            onJumpToLine={handleJumpToLine}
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
      />

      {isFullscreen && (
        <VectorLightboxModal
          svgContent={svgContent}
          baseFileName={tab.name || "diagram"}
          ariaLabel="Mermaid diagram fullscreen preview"
          isDarkSurface={isDarkSurface}
          exportScale={exportScale}
          onChangeExportScale={setExportScale}
          initialCanvasBg={canvasBg}
          onClose={() => setIsFullscreen(false)}
        />
      )}
    </div>
  );
};
