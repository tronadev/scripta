import React, { Suspense, lazy, useCallback, useEffect, useRef } from "react";
import { ArrowLeftRight, X } from "lucide-react";
import type { FileTab } from "../../../core/types/file.types";
import { useIsMobileViewport } from "../../../shared/hooks/useViewportMode";
import { useEditorStore } from "../../tabs/store";
import { useSettingsStore } from "../../settings/store/settingsStore";
import { useEditorView } from "../context/useEditorView";
import { DEFAULT_EDITOR_PANE_ID } from "../bridge/types";
import {
  SECONDARY_EDITOR_PANE_ID,
  useSplitEditorStore,
} from "../store/splitEditorStore";
import { CodeEditor } from "./CodeEditor";

const CompactFindReplaceBar = lazy(() =>
  import("./CompactFindReplaceBar").then((m) => ({
    default: m.CompactFindReplaceBar,
  })),
);

interface SplitEditorWorkspaceProps {
  activeTab: FileTab;
}

export const SplitEditorWorkspace: React.FC<SplitEditorWorkspaceProps> = ({
  activeTab,
}) => {
  const tabs = useEditorStore((s) => s.tabs);
  const setActiveTab = useEditorStore((s) => s.setActiveTab);
  const isSearching = useEditorStore((s) => s.isSearching);
  const findReplaceMode = useSettingsStore(
    (s) => s.settings.findReplaceMode ?? "dialog",
  );

  const isSplitEditorOpen = useSplitEditorStore((s) => s.isSplitEditorOpen);
  const secondaryTabId = useSplitEditorStore((s) => s.secondaryTabId);
  const activePaneId = useSplitEditorStore((s) => s.activePaneId);
  const splitRatio = useSplitEditorStore((s) => s.splitRatio);
  const setSecondaryTabId = useSplitEditorStore((s) => s.setSecondaryTabId);
  const setActivePaneId = useSplitEditorStore((s) => s.setActivePaneId);
  const setSplitRatio = useSplitEditorStore((s) => s.setSplitRatio);
  const closeSplitEditor = useSplitEditorStore((s) => s.closeSplitEditor);

  const { setActivePane } = useEditorView();

  const containerRef = useRef<HTMLDivElement>(null);
  const isDraggingRef = useRef(false);

  const isMobile = useIsMobileViewport();
  const showCompactSearch =
    isSearching && (isMobile || findReplaceMode === "compact");

  // Resolve secondary tab; fallback gracefully if it was closed
  const secondaryTab =
    tabs.find((t) => t.id === secondaryTabId) ??
    tabs.find((t) => t.id !== activeTab.id) ??
    activeTab;

  useEffect(() => {
    if (!isSplitEditorOpen) return;
    if (!secondaryTabId || !tabs.some((t) => t.id === secondaryTabId)) {
      const fallback = tabs.find((t) => t.id !== activeTab.id) ?? activeTab;
      if (fallback.id !== secondaryTabId) {
        setSecondaryTabId(fallback.id);
      }
    }
  }, [isSplitEditorOpen, secondaryTabId, tabs, activeTab, setSecondaryTabId]);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    isDraggingRef.current = true;
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
  }, []);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isDraggingRef.current || !containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      if (rect.width <= 0) return;
      setSplitRatio((e.clientX - rect.left) / rect.width);
    };

    const handleMouseUp = () => {
      if (isDraggingRef.current) {
        isDraggingRef.current = false;
        document.body.style.cursor = "";
        document.body.style.userSelect = "";
      }
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [setSplitRatio]);

  const focusPane = useCallback(
    (paneId: string) => {
      setActivePane(paneId);
      setActivePaneId(paneId);
    },
    [setActivePane, setActivePaneId],
  );

  const handleSwapPanes = useCallback(() => {
    const prevPrimaryId = activeTab.id;
    const prevSecondaryId = secondaryTab.id;
    if (prevPrimaryId === prevSecondaryId) return;
    setActiveTab(prevSecondaryId);
    setSecondaryTabId(prevPrimaryId);
  }, [activeTab.id, secondaryTab.id, setActiveTab, setSecondaryTabId]);

  // Single-pane fast path (also used on narrow mobile screens)
  if (!isSplitEditorOpen || isMobile) {
    return (
      <div className="h-full w-full flex flex-col overflow-hidden">
        {showCompactSearch && (
          <Suspense fallback={null}>
            <CompactFindReplaceBar />
          </Suspense>
        )}
        <div className="flex-1 min-h-0 overflow-hidden">
          <CodeEditor
            key={`primary-${activeTab.id}`}
            paneId={DEFAULT_EDITOR_PANE_ID}
            tabId={activeTab.id}
            initialContent={activeTab.content}
            content={activeTab.content}
            language={activeTab.language}
          />
        </div>
      </div>
    );
  }

  const isPrimaryFocused = activePaneId === DEFAULT_EDITOR_PANE_ID;
  const isSecondaryFocused = activePaneId === SECONDARY_EDITOR_PANE_ID;

  return (
    <div className="h-full w-full flex flex-col overflow-hidden relative bg-[var(--bg-app)]">
      {showCompactSearch && (
        <Suspense fallback={null}>
          <CompactFindReplaceBar />
        </Suspense>
      )}
      <div
        ref={containerRef}
        className="flex-1 min-h-0 w-full flex overflow-hidden relative bg-[var(--bg-app)]"
      >
      {/* Left / Primary Editor Pane */}
      <div
        style={{ width: `${splitRatio * 100}%` }}
        onMouseDown={() => focusPane(DEFAULT_EDITOR_PANE_ID)}
        onFocusCapture={() => focusPane(DEFAULT_EDITOR_PANE_ID)}
        className={`h-full flex flex-col overflow-hidden shrink-0 border-t-2 transition-colors ${
          isPrimaryFocused
            ? "border-t-[var(--accent)]"
            : "border-t-transparent"
        }`}
      >
        <div className="h-7 px-2 bg-[var(--bg-toolbar)] border-b border-[var(--border-color)] flex items-center justify-between gap-2 shrink-0 select-none">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                isPrimaryFocused
                  ? "bg-[var(--accent)]"
                  : "bg-[var(--text-subtle)]"
              }`}
            />
            <span className="text-[0.625rem] uppercase tracking-wider font-semibold text-[var(--text-muted)] shrink-0">
              Pane 1
            </span>
            <select
              value={activeTab.id}
              onChange={(e) => setActiveTab(e.target.value)}
              aria-label="Select file for left editor pane"
              className="text-[0.6875rem] bg-[var(--bg-app)] border border-[var(--border-subtle)] rounded px-1.5 py-0.5 text-[var(--text-main)] focus:outline-none focus:border-[var(--accent)] max-w-[200px] truncate cursor-pointer"
            >
              {tabs.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                  {t.isModified ? " •" : ""}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleSwapPanes();
            }}
            title="Swap left and right panes"
            className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-highlight)] hover:bg-[var(--bg-tab-hover)] transition-colors cursor-pointer"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex-1 overflow-hidden">
          <CodeEditor
            key={`primary-${activeTab.id}`}
            paneId={DEFAULT_EDITOR_PANE_ID}
            tabId={activeTab.id}
            initialContent={activeTab.content}
            content={activeTab.content}
            language={activeTab.language}
          />
        </div>
      </div>

      {/* Resizer Handle */}
      <div
        onMouseDown={handleMouseDown}
        className="w-2 relative shrink-0 bg-[var(--border-subtle)] hover:bg-[var(--accent-blue)] active:bg-[var(--accent)] cursor-col-resize flex items-center justify-center transition-colors group z-20"
        title="Drag to resize split editor"
      >
        <div className="w-0.5 h-6 rounded bg-[var(--text-subtle)] group-hover:bg-white group-active:bg-white transition-colors" />
      </div>

      {/* Right / Secondary Editor Pane */}
      <div
        style={{ width: `${(1 - splitRatio) * 100}%` }}
        onMouseDown={() => focusPane(SECONDARY_EDITOR_PANE_ID)}
        onFocusCapture={() => focusPane(SECONDARY_EDITOR_PANE_ID)}
        className={`h-full flex flex-col overflow-hidden flex-1 border-t-2 transition-colors ${
          isSecondaryFocused
            ? "border-t-[var(--accent)]"
            : "border-t-transparent"
        }`}
      >
        <div className="h-7 px-2 bg-[var(--bg-toolbar)] border-b border-[var(--border-color)] flex items-center justify-between gap-2 shrink-0 select-none">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                isSecondaryFocused
                  ? "bg-[var(--accent)]"
                  : "bg-[var(--text-subtle)]"
              }`}
            />
            <span className="text-[0.625rem] uppercase tracking-wider font-semibold text-[var(--text-muted)] shrink-0">
              Pane 2
            </span>
            <select
              value={secondaryTab.id}
              onChange={(e) => setSecondaryTabId(e.target.value)}
              aria-label="Select file for right editor pane"
              className="text-[0.6875rem] bg-[var(--bg-app)] border border-[var(--border-subtle)] rounded px-1.5 py-0.5 text-[var(--text-main)] focus:outline-none focus:border-[var(--accent)] max-w-[200px] truncate cursor-pointer"
            >
              {tabs.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                  {t.isModified ? " •" : ""}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              closeSplitEditor();
            }}
            title="Close split editor pane"
            className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--status-danger-text)] hover:bg-[var(--status-danger-bg)] transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex-1 overflow-hidden">
          <CodeEditor
            key={`secondary-${secondaryTab.id}`}
            paneId={SECONDARY_EDITOR_PANE_ID}
            tabId={secondaryTab.id}
            initialContent={secondaryTab.content}
            content={secondaryTab.content}
            language={secondaryTab.language}
          />
        </div>
      </div>
      </div>
    </div>
  );
};
