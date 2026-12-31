import React, { useState, useRef, useEffect, useCallback } from "react";
import {
  Search,
  Replace,
  FolderSearch,
  Bookmark,
  X,
  Minimize2,
} from "lucide-react";
import { Z_INDEX } from "../../../core/constants/zIndex";
import { useIsMobileViewport } from "../../../shared/hooks/useViewportMode";
import { useSettingsStore } from "../../settings/store/settingsStore";
import { useFindReplace } from "../hooks/useFindReplace";
import { FindTab } from "./search/FindTab";
import { ReplaceTab } from "./search/ReplaceTab";
import { WorkspaceSearchTab } from "./search/WorkspaceSearchTab";
import { MarkTab } from "./search/MarkTab";

export const FindReplaceModal: React.FC = () => {
  const isMobile = useIsMobileViewport();
  const findReplaceMode = useSettingsStore(
    (s) => s.settings.findReplaceMode ?? "dialog",
  );
  const updateSettings = useSettingsStore((s) => s.updateSettings);

  const {
    isSearching,
    tabs,
    activeTab,
    options,
    statusMessage,
    markedCount,
    workspaceResults,
    setActiveTabType,
    setOptions,
    handleClose,
    handleFindNext,
    handleFindPrev,
    handleCount,
    handleFindAllInCurrent,
    handleFindAllInOpen,
    handleSearchWorkspace,
    handleClearWorkspaceResults,
    handleReplaceOnce,
    handleReplaceAll,
    handleReplaceAllInOpenDocs,
    handleMarkAll,
    handleClearMarks,
    handleCopyMarkedText,
    handleSelectWorkspaceResult,
  } = useFindReplace();

  // Draggable positioning state
  const [position, setPosition] = useState<{ x: number; y: number }>({
    x: 80,
    y: 80,
  });
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({
    x: 0,
    y: 0,
  });

  const modalRef = useRef<HTMLDivElement>(null);

  // Drag listeners
  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    setIsDragging(true);
    setDragOffset({
      x: e.clientX - position.x,
      y: e.clientY - position.y,
    });
  };

  const handleMouseMove = useCallback(
    (e: MouseEvent) => {
      if (!isDragging) return;
      const newX = Math.max(
        10,
        Math.min(window.innerWidth - 380, e.clientX - dragOffset.x),
      );
      const newY = Math.max(
        40,
        Math.min(window.innerHeight - 200, e.clientY - dragOffset.y),
      );
      setPosition({ x: newX, y: newY });
    },
    [isDragging, dragOffset],
  );

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
  }, []);

  useEffect(() => {
    if (isDragging) {
      window.addEventListener("mousemove", handleMouseMove);
      window.addEventListener("mouseup", handleMouseUp);
      return () => {
        window.removeEventListener("mousemove", handleMouseMove);
        window.removeEventListener("mouseup", handleMouseUp);
      };
    }
  }, [isDragging, handleMouseMove, handleMouseUp]);

  if (!isSearching || isMobile || findReplaceMode === "compact") return null;

  return (
    <div
      ref={modalRef}
      style={{
        zIndex: Z_INDEX.WORKSPACE_FLOATING,
        top: `${position.y}px`,
        left: `${position.x}px`,
        pointerEvents: "auto",
      }}
      className="fixed w-[92vw] max-w-[560px] bg-[var(--bg-surface-elevated)] border border-[var(--border-color)] rounded-lg shadow-2xl overflow-hidden animate-fade-in text-xs select-none"
    >
      {/* 1. Draggable Window Titlebar */}
      <div
        onMouseDown={handleMouseDown}
        className="px-3 py-2 bg-[var(--bg-surface)] border-b border-[var(--border-color)] flex items-center justify-between cursor-move text-xs select-none"
      >
        <div className="flex items-center gap-2 font-semibold text-[var(--text-highlight)]">
          <span>Find &amp; Replace</span>
        </div>

        <div
          className="flex items-center gap-1"
          onMouseDown={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => updateSettings({ findReplaceMode: "compact" })}
            className="text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors p-1 rounded cursor-pointer"
            title="Switch to Compact Bar"
            aria-label="Switch to Compact Bar"
          >
            <Minimize2 className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={handleClose}
            className="text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors p-0.5 rounded cursor-pointer"
            title="Close (Esc)"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 2. Top Tabs (Find, Replace, Find in Workspace, Mark) */}
      <div className="flex items-center px-2 pt-2 border-b border-[var(--border-color)] bg-[var(--bg-toolbar)] gap-1 overflow-x-auto scrollbar-none">
        <button
          onClick={() => setActiveTabType("find")}
          className={`px-3 py-1.5 rounded-t-sm text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer border-b-2 ${
            activeTab === "find"
              ? "border-[var(--accent)] text-[var(--text-highlight)] bg-[var(--bg-surface)]"
              : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-main)]"
          }`}
        >
          <Search className="w-3.5 h-3.5 text-[var(--accent)]" />
          <span>Find</span>
        </button>

        <button
          onClick={() => setActiveTabType("replace")}
          className={`px-3 py-1.5 rounded-t-sm text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer border-b-2 ${
            activeTab === "replace"
              ? "border-[var(--accent-blue)] text-[var(--text-highlight)] bg-[var(--bg-surface)]"
              : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-main)]"
          }`}
        >
          <Replace className="w-3.5 h-3.5 text-[var(--accent-blue)]" />
          <span>Replace</span>
        </button>

        <button
          onClick={() => setActiveTabType("workspace")}
          className={`px-3 py-1.5 rounded-t-sm text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer border-b-2 ${
            activeTab === "workspace"
              ? "border-[var(--accent-purple)] text-[var(--text-highlight)] bg-[var(--bg-surface)]"
              : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-main)]"
          }`}
        >
          <FolderSearch className="w-3.5 h-3.5 text-[var(--accent-purple)]" />
          <span>Find in Workspace</span>
        </button>

        <button
          onClick={() => setActiveTabType("mark")}
          className={`px-3 py-1.5 rounded-t-sm text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer border-b-2 ${
            activeTab === "mark"
              ? "border-[var(--accent-hover)] text-[var(--text-highlight)] bg-[var(--bg-surface)]"
              : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-main)]"
          }`}
        >
          <Bookmark className="w-3.5 h-3.5 text-[var(--accent-hover)]" />
          <span>Mark</span>
        </button>
      </div>

      {/* 3. Tab Body Container */}
      <div className="p-4 bg-[var(--bg-surface-elevated)] max-h-[75vh] overflow-y-auto">
        {activeTab === "find" && (
          <FindTab
            options={options}
            onChangeOptions={setOptions}
            onFindNext={() => handleFindNext()}
            onFindPrev={() => handleFindPrev()}
            onCount={handleCount}
            onFindAllInCurrent={handleFindAllInCurrent}
            onFindAllInOpen={handleFindAllInOpen}
          />
        )}

        {activeTab === "replace" && (
          <ReplaceTab
            options={options}
            onChangeOptions={setOptions}
            onFindNext={() => handleFindNext()}
            onFindPrev={() => handleFindPrev()}
            onReplaceOnce={() => handleReplaceOnce()}
            onReplaceAll={handleReplaceAll}
            onReplaceAllInOpenDocs={handleReplaceAllInOpenDocs}
          />
        )}

        {activeTab === "workspace" && (
          <WorkspaceSearchTab
            options={options}
            onChangeOptions={setOptions}
            onSearchWorkspace={handleSearchWorkspace}
            onClearResults={handleClearWorkspaceResults}
            onSwitchToReplace={() => setActiveTabType("replace")}
            results={workspaceResults}
            openTabCount={tabs.length}
            onSelectResult={handleSelectWorkspaceResult}
          />
        )}

        {activeTab === "mark" && (
          <MarkTab
            options={options}
            onChangeOptions={setOptions}
            onMarkAll={handleMarkAll}
            onClearMarks={handleClearMarks}
            onCopyMarkedText={handleCopyMarkedText}
            markedCount={markedCount}
          />
        )}
      </div>

      {/* 4. Status Bar Footer (only shown when a status message exists) */}
      {statusMessage && (
        <div
          className="h-7 px-3 bg-[var(--bg-surface)] border-t border-[var(--border-subtle)] flex items-center justify-center text-[0.6875rem] font-mono text-[var(--status-warning-text)] truncate"
          aria-live="polite"
        >
          {statusMessage}
        </div>
      )}
    </div>
  );
};
