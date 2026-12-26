import React from "react";
import { ArrowDown, ArrowUp, Hash, FileSearch, Layers } from "lucide-react";
import type { SearchOptions } from "../../services/searchService";
import { SearchOptionsPanel } from "./SearchOptionsPanel";
import {
  SEARCH_ACTIONS_COL_CLASS,
  SEARCH_BTN_COMPACT_CLASS,
  SEARCH_BTN_PRIMARY_CLASS,
  SEARCH_BTN_SECONDARY_CLASS,
  SEARCH_INPUT_CLASS,
  SEARCH_LABEL_CLASS,
  SEARCH_TAB_GRID_CLASS,
} from "./searchLayout";

interface FindTabProps {
  options: SearchOptions;
  onChangeOptions: (opts: SearchOptions) => void;
  onFindNext: () => void;
  onFindPrev: () => void;
  onCount: () => void;
  onFindAllInCurrent: () => void;
  onFindAllInOpen: () => void;
}

export const FindTab: React.FC<FindTabProps> = ({
  options,
  onChangeOptions,
  onFindNext,
  onFindPrev,
  onCount,
  onFindAllInCurrent,
  onFindAllInOpen,
}) => {
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      if (e.shiftKey) {
        onFindPrev();
      } else {
        onFindNext();
      }
    }
  };

  return (
    <div>
      <div className={SEARCH_TAB_GRID_CLASS}>
        <div className="space-y-2">
          <div>
            <label className={SEARCH_LABEL_CLASS}>Find what:</label>
            <input
              type="text"
              value={options.findText}
              onChange={(e) =>
                onChangeOptions({ ...options, findText: e.target.value })
              }
              onKeyDown={handleKeyDown}
              placeholder="Enter text to find..."
              className={SEARCH_INPUT_CLASS}
              autoFocus
            />
          </div>
          <p className="text-[0.625rem] text-[var(--text-subtle)]">
            Enter: next match · Shift+Enter: previous match
          </p>
        </div>

        {/* Action Buttons Column (max 4 compact rows) */}
        <div className={SEARCH_ACTIONS_COL_CLASS}>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              onClick={onFindNext}
              disabled={!options.findText}
              className={SEARCH_BTN_PRIMARY_CLASS}
              title="Find Next (Enter)"
              aria-label="Find Next"
            >
              <ArrowDown className="w-3.5 h-3.5 shrink-0" />
              <span>Next</span>
            </button>

            <button
              onClick={onFindPrev}
              disabled={!options.findText}
              className={SEARCH_BTN_SECONDARY_CLASS}
              title="Find Previous (Shift+Enter)"
              aria-label="Find Previous"
            >
              <ArrowUp className="w-3.5 h-3.5 shrink-0" />
              <span>Prev</span>
            </button>
          </div>

          <button
            onClick={onCount}
            disabled={!options.findText}
            className={SEARCH_BTN_SECONDARY_CLASS}
          >
            <Hash className="w-3.5 h-3.5 shrink-0 text-[var(--accent-yellow)]" />
            <span>Count</span>
          </button>

          <button
            onClick={onFindAllInCurrent}
            disabled={!options.findText}
            className={SEARCH_BTN_COMPACT_CLASS}
            title="Find All in Current Document"
          >
            <FileSearch className="w-3.5 h-3.5 shrink-0 text-[var(--accent)]" />
            <span>Find in Current Doc</span>
          </button>

          <button
            onClick={onFindAllInOpen}
            disabled={!options.findText}
            className={SEARCH_BTN_COMPACT_CLASS}
            title="Find All in All Opened Tabs"
          >
            <Layers className="w-3.5 h-3.5 shrink-0 text-[var(--accent-blue)]" />
            <span>Find in All Tabs</span>
          </button>
        </div>
      </div>

      <SearchOptionsPanel
        options={options}
        onChange={onChangeOptions}
        showInSelection={true}
      />
    </div>
  );
};
