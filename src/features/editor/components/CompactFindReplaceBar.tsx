import React, { useEffect, useRef } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Replace,
  Maximize2,
  X,
} from "lucide-react";
import { useSettingsStore } from "../../settings/store/settingsStore";
import { useFindReplace } from "../hooks/useFindReplace";

/**
 * Compact Zed-style Find & Replace bar docked at the top of the editor pane.
 * Forced on mobile viewports (<768px) and toggleable with the full dialog on desktop.
 */
export const CompactFindReplaceBar: React.FC = () => {
  const updateSettings = useSettingsStore((s) => s.updateSettings);
  const {
    options,
    showReplaceRow,
    matchIndex,
    matchTotal,
    hasInvalidRegex,
    patchOptions,
    toggleReplaceRow,
    handleClose,
    handleFindNext,
    handleFindPrev,
    handleReplaceOnce,
    handleReplaceAll,
  } = useFindReplace();

  const findInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    findInputRef.current?.focus();
    findInputRef.current?.select();
  }, []);

  const isRegex = options.searchMode === "regex";

  const handleFindKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (e.shiftKey) {
        handleFindPrev({ focusEditor: false });
      } else {
        handleFindNext({ focusEditor: false });
      }
    }
  };

  const handleReplaceKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleReplaceOnce({ focusEditor: false });
    }
  };

  const toggleOptionBtnClass = (active: boolean) =>
    `h-5 px-1.5 rounded-sm font-mono text-[0.6875rem] font-semibold leading-none transition-colors cursor-pointer ${
      active
        ? "bg-[var(--accent)]/18 text-[var(--accent)]"
        : "text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-tab-hover)]"
    }`;

  const iconBtnClass =
    "h-8 w-8 sm:h-7 sm:w-7 flex items-center justify-center rounded-sm text-[var(--text-muted)] hover:text-[var(--text-highlight)] hover:bg-[var(--bg-tab-hover)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer shrink-0";

  const hasQuery = options.findText.length > 0;
  const counterLabel = hasInvalidRegex
    ? "Regex!"
    : hasQuery
      ? `${matchIndex}/${matchTotal}`
      : "";
  const isNoMatch = hasQuery && (hasInvalidRegex || matchTotal === 0);

  return (
    <div
      role="search"
      aria-label="Find and Replace"
      className="w-full bg-[var(--bg-toolbar)] border-b border-[var(--border-color)] px-2 py-1.5 flex flex-col gap-1.5 shrink-0 select-none z-20"
    >
      {/* Row 1: Find input + inline flags + navigation + mode toggle */}
      <div className="flex flex-wrap sm:flex-nowrap items-center gap-1.5 min-w-0">
        <div
          className={`flex-1 min-w-[150px] flex items-center h-8 sm:h-7 pl-2 pr-1 rounded-sm bg-[var(--bg-app)] border transition-colors ${
            hasInvalidRegex
              ? "border-[var(--status-danger-border)]"
              : "border-[var(--border-color)] focus-within:border-[var(--accent)]"
          }`}
        >
          <input
            ref={findInputRef}
            type="text"
            value={options.findText}
            onChange={(e) => patchOptions({ findText: e.target.value })}
            onKeyDown={handleFindKeyDown}
            placeholder="Find in file..."
            aria-label="Find text"
            className="flex-1 min-w-0 bg-transparent text-[var(--text-main)] placeholder:text-[var(--text-subtle)] font-mono text-xs focus:outline-none"
          />

          <div className="flex items-center gap-0.5 ml-1 shrink-0">
            <button
              type="button"
              onClick={() => patchOptions({ matchCase: !options.matchCase })}
              aria-pressed={options.matchCase}
              aria-label="Match case"
              title="Match Case"
              className={toggleOptionBtnClass(options.matchCase)}
            >
              Aa
            </button>

            <button
              type="button"
              onClick={() =>
                patchOptions({ matchWholeWord: !options.matchWholeWord })
              }
              aria-pressed={options.matchWholeWord}
              aria-label="Match whole word"
              title="Match Whole Word"
              className={`${toggleOptionBtnClass(options.matchWholeWord)} underline underline-offset-2`}
            >
              ab
            </button>

            <button
              type="button"
              onClick={() =>
                patchOptions({ searchMode: isRegex ? "normal" : "regex" })
              }
              aria-pressed={isRegex}
              aria-label="Use regular expression"
              title="Regular Expression"
              className={toggleOptionBtnClass(isRegex)}
            >
              .*
            </button>
          </div>
        </div>

        <div className="flex items-center gap-0.5 shrink-0 ml-auto">
          {counterLabel && (
            <span
              aria-live="polite"
              className={`px-1.5 text-[0.6875rem] font-mono tabular-nums whitespace-nowrap ${
                isNoMatch
                  ? "text-[var(--status-danger-text)]"
                  : "text-[var(--text-muted)]"
              }`}
            >
              {counterLabel}
            </span>
          )}

          <button
            type="button"
            onClick={() => handleFindPrev({ focusEditor: false })}
            disabled={!hasQuery || hasInvalidRegex}
            aria-label="Find Previous"
            title="Previous Match (Shift+Enter)"
            className={iconBtnClass}
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => handleFindNext({ focusEditor: false })}
            disabled={!hasQuery || hasInvalidRegex}
            aria-label="Find Next"
            title="Next Match (Enter)"
            className={iconBtnClass}
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          <div className="w-px h-4 bg-[var(--border-subtle)] mx-0.5 shrink-0" />

          <button
            type="button"
            onClick={toggleReplaceRow}
            aria-expanded={showReplaceRow}
            aria-label="Toggle Replace"
            title="Toggle Replace"
            className={`${iconBtnClass} ${
              showReplaceRow
                ? "bg-[var(--accent)]/18 text-[var(--accent)] hover:text-[var(--accent)]"
                : ""
            }`}
          >
            <Replace className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => updateSettings({ findReplaceMode: "dialog" })}
            aria-label="Switch to Full Dialog"
            title="Switch to Full Dialog"
            className={`${iconBtnClass} hidden md:flex`}
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close"
            title="Close (Esc)"
            className={iconBtnClass}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Row 2: Collapsible Replace row */}
      {showReplaceRow && (
        <div className="flex items-center gap-1.5 min-w-0">
          <input
            type="text"
            value={options.replaceText}
            onChange={(e) => patchOptions({ replaceText: e.target.value })}
            onKeyDown={handleReplaceKeyDown}
            placeholder="Replace with..."
            aria-label="Replace text"
            className="flex-1 min-w-0 h-8 sm:h-7 px-2 rounded-sm bg-[var(--bg-app)] border border-[var(--border-color)] text-[var(--text-main)] placeholder:text-[var(--text-subtle)] font-mono text-xs focus:outline-none focus:border-[var(--accent)]"
          />

          <button
            type="button"
            onClick={() => handleReplaceOnce({ focusEditor: false })}
            disabled={!hasQuery || hasInvalidRegex}
            aria-label="Replace"
            title="Replace Current Match (Enter)"
            className={iconBtnClass}
          >
            <Replace className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={handleReplaceAll}
            disabled={!hasQuery || hasInvalidRegex}
            aria-label="Replace All"
            title="Replace All Matches"
            className="h-8 sm:h-7 px-2 flex items-center justify-center rounded-sm border border-[var(--border-color)] bg-[var(--bg-surface)] text-[0.6875rem] font-medium text-[var(--text-main)] hover:bg-[var(--bg-tab-hover)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer shrink-0"
          >
            All
          </button>
        </div>
      )}
    </div>
  );
};
