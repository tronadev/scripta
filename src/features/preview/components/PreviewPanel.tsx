import React, { Suspense, useState, useMemo, useRef, useCallback } from "react";
import type { FileTab } from "../../../core/types/file.types";
import { getPreviewAdapter } from "../adapters/registry";
import {
  Eye,
  Code,
  Image as ImageIcon,
  Globe,
  Terminal,
  FileCode,
  FileText,
  Braces,
  Palette,
  Table as TableIcon,
  Printer,
  Sigma,
} from "lucide-react";
import { useEditorStore } from "../../tabs/store";
import { useSettingsStore } from "../../settings/store/settingsStore";
import { checkPreviewThreshold } from "../../../core/constants/previewLimits";
import { PreviewThresholdFallback } from "./PreviewThresholdFallback";
import { printLiveElement } from "../../../core/utils/printUtils";

interface PreviewPanelProps {
  tab: FileTab;
}

export const PreviewPanel: React.FC<PreviewPanelProps> = ({ tab }) => {
  const [headerActions, setHeaderActions] = useState<React.ReactNode>(null);
  const [printHandler, setPrintHandler] = useState<
    (() => void | Promise<void>) | null
  >(null);
  const [isPrinting, setIsPrinting] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);
  const previewMode = useEditorStore((s) => s.previewMode);
  const settings = useSettingsStore((s) => s.settings);
  const bypassedPreviewTabIds = useEditorStore((s) => s.bypassedPreviewTabIds);
  const bypassPreviewThreshold = useEditorStore(
    (s) => s.bypassPreviewThreshold,
  );

  const adapter = getPreviewAdapter(tab.previewType);
  const AdapterComponent = adapter.Component;

  // Soft threshold check: only active in split or auto mode when content is actively edited side-by-side
  const isSplitOrAuto = previewMode === "split" || previewMode === "auto";
  const isBypassed = bypassedPreviewTabIds.includes(tab.id);

  const thresholdResult = useMemo(() => {
    if (!isSplitOrAuto || isBypassed || !tab.content) {
      return null;
    }
    const result = checkPreviewThreshold(
      tab.content,
      tab.previewType,
      settings.previewPerfPreset || "balanced",
    );
    return result.exceeds ? result : null;
  }, [
    isSplitOrAuto,
    isBypassed,
    tab.content,
    tab.previewType,
    settings.previewPerfPreset,
  ]);

  // Stable wrapper so React state setter accepts (fn | null) correctly
  const handleSetPrintHandler = useCallback(
    (fn: (() => void | Promise<void>) | null) => setPrintHandler(() => fn),
    [],
  );

  const handlePrint = useCallback(async () => {
    if (isPrinting) return;
    setIsPrinting(true);
    try {
      if (printHandler) {
        await printHandler();
      } else if (contentRef.current) {
        printLiveElement(contentRef.current, { title: tab.name });
      }
    } finally {
      setIsPrinting(false);
    }
  }, [isPrinting, printHandler, tab.name]);

  const renderIcon = () => {
    switch (adapter.iconType) {
      case "image":
        return (
          <ImageIcon className="w-3.5 h-3.5 text-[var(--accent-yellow)]" />
        );
      case "svg":
        return <Code className="w-3.5 h-3.5 text-[var(--accent-purple)]" />;
      case "html":
        return <Globe className="w-3.5 h-3.5 text-[var(--accent-blue)]" />;
      case "console":
        return <Terminal className="w-3.5 h-3.5 text-[var(--accent)]" />;
      case "text":
        return <FileText className="w-3.5 h-3.5 text-[var(--accent)]" />;
      case "json":
        return <Braces className="w-3.5 h-3.5 text-[var(--accent-yellow)]" />;
      case "css":
        return <Palette className="w-3.5 h-3.5 text-[var(--accent-red)]" />;
      case "csv":
        return <TableIcon className="w-3.5 h-3.5 text-[var(--accent)]" />;
      case "latex":
        return <Sigma className="w-3.5 h-3.5 text-[var(--accent-purple)]" />;
      case "mermaid":
      case "markdown":
        return <Eye className="w-3.5 h-3.5 text-[var(--accent)]" />;
      default:
        return <FileCode className="w-3.5 h-3.5 text-[var(--text-muted)]" />;
    }
  };

  return (
    <div className="h-full w-full flex flex-col bg-[var(--bg-preview)] border-l border-[var(--border-color)] overflow-hidden">
      {/* Unified Single Header Bar */}
      <div className="min-h-7 py-0.5 sm:py-0 sm:h-[29px] px-2 sm:px-3 flex flex-wrap items-center justify-between gap-1.5 bg-[var(--bg-toolbar)] border-b border-[var(--border-color)] text-xs text-[var(--text-muted)] font-medium shrink-0 select-none">
        {/* Leading: Icon + Context-aware Panel Title */}
        <div className="flex items-center gap-2 min-w-0">
          {renderIcon()}
          <span
            className={`uppercase tracking-wider font-semibold text-[0.6875rem] text-[var(--text-main)] truncate ${
              !thresholdResult && headerActions ? "hidden sm:inline" : ""
            }`}
          >
            {adapter.badge === "CONSOLE" ? "CONSOLE" : "PREVIEW PANEL"}
          </span>
        </div>

        {/* Trailing: Injected UI actions from active adapter + Print button */}
        <div className="flex items-center gap-1.5 shrink-0">
          {!thresholdResult && headerActions}
          {!thresholdResult && adapter.type !== "none" && (
            <button
              type="button"
              onClick={() => void handlePrint()}
              disabled={isPrinting}
              title="Print / Export preview"
              aria-label="Print preview"
              className="p-1 text-[var(--text-muted)] hover:text-[var(--text-highlight)] disabled:opacity-50 disabled:cursor-wait transition-colors rounded hover:bg-[var(--bg-surface-elevated)] cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Dynamic Adapter Content or Threshold Fallback */}
      <div ref={contentRef} className="flex-1 w-full h-full overflow-hidden relative">
        {thresholdResult ? (
          <PreviewThresholdFallback
            tab={tab}
            checkResult={thresholdResult}
            onRenderAnyway={() => bypassPreviewThreshold(tab.id)}
          />
        ) : (
          <Suspense
            fallback={
              <div className="h-full w-full flex items-center justify-center text-xs text-[var(--text-muted)]">
                Loading preview...
              </div>
            }
          >
            <AdapterComponent
              key={`${tab.id}-${tab.previewType}`}
              tab={tab}
              setHeaderActions={setHeaderActions}
              setPrintHandler={handleSetPrintHandler}
            />
          </Suspense>
        )}
      </div>
    </div>
  );
};
