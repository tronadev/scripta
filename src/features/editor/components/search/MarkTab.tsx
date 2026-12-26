import React from "react";
import { Bookmark, Eraser, Copy } from "lucide-react";
import type { SearchOptions } from "../../services/searchService";
import { SearchOptionsPanel } from "./SearchOptionsPanel";
import {
  SEARCH_ACTION_DIVIDER_CLASS,
  SEARCH_ACTIONS_COL_CLASS,
  SEARCH_BTN_COMPACT_CLASS,
  SEARCH_BTN_PRIMARY_CLASS,
  SEARCH_BTN_SECONDARY_CLASS,
  SEARCH_INPUT_CLASS,
  SEARCH_LABEL_CLASS,
  SEARCH_TAB_GRID_CLASS,
} from "./searchLayout";

interface MarkTabProps {
  options: SearchOptions;
  onChangeOptions: (opts: SearchOptions) => void;
  onMarkAll: () => void;
  onClearMarks: () => void;
  onCopyMarkedText: () => void;
  markedCount: number;
}

export const MarkTab: React.FC<MarkTabProps> = ({
  options,
  onChangeOptions,
  onMarkAll,
  onClearMarks,
  onCopyMarkedText,
  markedCount,
}) => {
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      onMarkAll();
    }
  };

  return (
    <div>
      <div className={SEARCH_TAB_GRID_CLASS}>
        <div className="space-y-2">
          <div>
            <label className={SEARCH_LABEL_CLASS}>Find what to mark:</label>
            <input
              type="text"
              value={options.findText}
              onChange={(e) =>
                onChangeOptions({ ...options, findText: e.target.value })
              }
              onKeyDown={handleKeyDown}
              placeholder="Text or pattern to mark..."
              className={SEARCH_INPUT_CLASS}
              autoFocus
            />
          </div>

          <p
            className={`text-[0.625rem] font-mono ${
              markedCount > 0
                ? "text-[var(--accent-hover)]"
                : "text-[var(--text-subtle)]"
            }`}
          >
            {markedCount > 0
              ? `Currently highlighted: ${markedCount} occurrence(s)`
              : "No active marks in current document"}
          </p>
        </div>

        {/* Action Buttons Column */}
        <div className={SEARCH_ACTIONS_COL_CLASS}>
          <button
            onClick={onMarkAll}
            disabled={!options.findText}
            className={SEARCH_BTN_PRIMARY_CLASS}
          >
            <Bookmark className="w-3.5 h-3.5 shrink-0" />
            <span>Mark All</span>
          </button>

          <div
            className={SEARCH_ACTION_DIVIDER_CLASS}
            role="separator"
            aria-hidden="true"
          />

          <button
            onClick={onClearMarks}
            disabled={markedCount === 0}
            className={SEARCH_BTN_SECONDARY_CLASS}
          >
            <Eraser className="w-3.5 h-3.5 shrink-0 text-[var(--status-danger-text)]" />
            <span>Clear All Marks</span>
          </button>

          <button
            onClick={onCopyMarkedText}
            disabled={markedCount === 0}
            className={SEARCH_BTN_COMPACT_CLASS}
          >
            <Copy className="w-3.5 h-3.5 shrink-0 text-[var(--accent-yellow)]" />
            <span>Copy Marked Text</span>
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
