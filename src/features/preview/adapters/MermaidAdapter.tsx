import React, { useEffect, useState, useCallback, useRef } from "react";
import type { PreviewAdapterProps } from "./types";
import type { MermaidTheme } from "../../../core/types/file.types";
import { Copy, Check, Workflow } from "lucide-react";
import { useEditorStore } from "../../tabs/store";
import { useSettingsStore } from "../../settings/store/settingsStore";
import { renderMermaidDiagram } from "../services/mermaidExportService";
import { useSystemPrefersDark } from "../hooks/useSystemPrefersDark";
import { useVectorPanZoom } from "../hooks/useVectorPanZoom";
import { MermaidExportMenu } from "../components/MermaidExportMenu";
import { PreviewZoomControls } from "../components/PreviewZoomControls";
import { EmptyState } from "../../../shared/components/EmptyState";
import { InlineBanner } from "../../../shared/components/InlineBanner";

const MERMAID_STARTERS: Array<{ label: string; code: string }> = [
  {
    label: "Flowchart",
    code: `flowchart TD
  A[Start] --> B{Valid Input?}
  B -->|Yes| C[Process Data]
  B -->|No| D[Show Warning]
  C --> E[Done]`,
  },
  {
    label: "Sequence",
    code: `sequenceDiagram
  participant User
  participant App
  participant Storage
  User->>App: Edit Document
  App->>Storage: Auto-Save (1s)
  Storage-->>App: Saved`,
  },
  {
    label: "ER Diagram",
    code: `erDiagram
  WORKSPACE ||--o{ TAB : contains
  TAB {
    string id
    string name
    string language
  }`,
  },
];

const MERMAID_THEMES: Array<{ value: MermaidTheme; label: string }> = [
  { value: "auto", label: "Auto" },
  { value: "dark", label: "Dark" },
  { value: "default", label: "Default" },
  { value: "forest", label: "Forest" },
  { value: "neutral", label: "Neutral" },
];

export const MermaidAdapter: React.FC<PreviewAdapterProps> = ({
  tab,
  setHeaderActions,
}) => {
  const [svgContent, setSvgContent] = useState<string>("");
  const [renderError, setRenderError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const mermaidTheme = useSettingsStore((s) => s.settings.mermaidTheme) ?? "auto";
  const appTheme = useSettingsStore((s) => s.settings.theme);
  const systemPrefersDark = useSystemPrefersDark();
  const effectiveAppTheme =
    appTheme === "system" ? (systemPrefersDark ? "dark" : "light") : appTheme;
  const lastRenderedContentRef = useRef<string | null>(null);
  const updateSettings = useSettingsStore((s) => s.updateSettings);
  const updateTabContent = useEditorStore((s) => s.updateTabContent);

  const rawContent = tab.content || "";
  const isEmpty = !rawContent.trim();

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
  });

  // Render immediately on theme change, debounced on content edits (stale-while-error)
  useEffect(() => {
    if (isEmpty) {
      return;
    }

    let isCancelled = false;
    const isThemeOnlyChange = lastRenderedContentRef.current === rawContent;
    const delayMs = isThemeOnlyChange ? 0 : 250;

    const timer = setTimeout(() => {
      void (async () => {
        try {
          const { svg } = await renderMermaidDiagram(
            rawContent,
            mermaidTheme,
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
          const errMsg = e instanceof Error ? e.message : String(e);
          if (!isCancelled) {
            setRenderError(errMsg || "Invalid Mermaid Syntax");
          }
        }
      })();
    }, delayMs);

    return () => {
      isCancelled = true;
      clearTimeout(timer);
    };
  }, [rawContent, isEmpty, mermaidTheme, effectiveAppTheme]);

  const handleCopySvg = useCallback(async () => {
    if (!svgContent) return;
    try {
      await navigator.clipboard.writeText(svgContent);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  }, [svgContent]);

  // Inject header controls into unified PreviewPanel bar
  useEffect(() => {
    if (isEmpty || !svgContent) {
      setHeaderActions?.(null);
      return;
    }

    setHeaderActions?.(
      <div className="flex items-center gap-1.5 select-none">
        <select
          value={mermaidTheme}
          onChange={(e) =>
            updateSettings({ mermaidTheme: e.target.value as MermaidTheme })
          }
          title="Mermaid Diagram Theme"
          className="px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-color)] text-[0.625rem] text-[var(--text-main)] focus:outline-hidden focus:border-[var(--border-active)] cursor-pointer"
        >
          {MERMAID_THEMES.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>

        <div className="h-3.5 w-px bg-[var(--border-subtle)]" />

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
          baseFileName={tab.name || "diagram"}
        />
      </div>,
    );

    return () => setHeaderActions?.(null);
  }, [
    isEmpty,
    svgContent,
    setHeaderActions,
    mermaidTheme,
    updateSettings,
    zoom,
    setZoom,
    handleFitToView,
    handleResetView,
    handleCopySvg,
    copied,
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
        detail={renderError}
      />
    );
  }

  return (
    <div className="h-full w-full flex flex-col overflow-hidden relative bg-[var(--bg-preview)]">
      {/* Docked non-destructive error banner when editing breaks syntax */}
      {renderError && (
        <div className="px-3 pt-2.5 shrink-0 z-10">
          <InlineBanner
            variant="error"
            compact
            dismissible={false}
            message={renderError}
          />
        </div>
      )}

      {/* Interactive Pan & Zoom Canvas */}
      <div
        ref={canvasRef}
        {...pointerHandlers}
        className={`flex-1 w-full h-full overflow-hidden flex items-center justify-center bg-canvas-dots select-none touch-none ${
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
      </div>

      <div className="pointer-events-none absolute bottom-2 right-3 text-[0.625rem] text-[var(--text-muted)] opacity-60 select-none">
        Drag to pan • Scroll or Pinch to zoom
      </div>
    </div>
  );
};
