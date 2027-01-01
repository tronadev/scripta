import React from "react";
import {
  ArrowDown,
  ArrowUp,
  Replace,
  ReplaceAll,
  Layers,
} from "lucide-react";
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

interface ReplaceTabProps {
  options: SearchOptions;
  onChangeOptions: (opts: SearchOptions) => void;
  onFindNext: () => void;
  onFindPrev: () => void;
  onReplaceOnce: () => void;
  onReplaceAll: () => void;
  onReplaceAllInOpenDocs: () => void;
}

export const ReplaceTab: React.FC<ReplaceTabProps> = ({
  options,
  onChangeOptions,
  onFindNext,
  onFindPrev,
  onReplaceOnce,
  onReplaceAll,
  onReplaceAllInOpenDocs,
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
        <div className="space-y-2.5">
          <div>
            <label className={SEARCH_LABEL_CLASS}>Find what:</label>
            <input
              type="text"
              value={options.findText}
              onChange={(e) =>
                onChangeOptions({ ...options, findText: e.target.value })
              }
              onKeyDown={handleKeyDown}
              placeholder="Text to replace..."
              className={SEARCH_INPUT_CLASS}
              autoFocus
            />
          </div>

          <div>
            <label className={SEARCH_LABEL_CLASS}>Replace with:</label>
            <input
              type="text"
              value={options.replaceText}
              onChange={(e) =>
                onChangeOptions({ ...options, replaceText: e.target.value })
              }
              onKeyDown={handleKeyDown}
              placeholder="Replacement text..."
              className={SEARCH_INPUT_CLASS}
            />
          </div>
        </div>

        {/* Action Buttons Column */}
        <div className={SEARCH_ACTIONS_COL_CLASS}>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              onClick={onFindNext}
              disabled={!options.findText}
              className={SEARCH_BTN_SECONDARY_CLASS}
              title="Find Next (Enter)"
              aria-label="Find Next"
            >
              <ArrowDown className="w-3.5 h-3.5 shrink-0 text-[var(--accent-blue)]" />
              <span>Next</span>
            </button>

            <button
              onClick={onFindPrev}
              disabled={!options.findText}
              className={SEARCH_BTN_SECONDARY_CLASS}
              title="Find Previous (Shift+Enter)"
              aria-label="Find Previous"
            >
              <ArrowUp className="w-3.5 h-3.5 shrink-0 text-[var(--accent-blue)]" />
              <span>Prev</span>
            </button>
          </div>

          <button
            onClick={onReplaceOnce}
            disabled={!options.findText}
            className={SEARCH_BTN_PRIMARY_CLASS}
          >
            <Replace className="w-3.5 h-3.5 shrink-0" />
            <span>Replace</span>
          </button>

          <div
            className={SEARCH_ACTION_DIVIDER_CLASS}
            role="separator"
            aria-hidden="true"
          />

          <button
            onClick={onReplaceAll}
            disabled={!options.findText}
            className={SEARCH_BTN_SECONDARY_CLASS}
          >
            <ReplaceAll className="w-3.5 h-3.5 shrink-0 text-[var(--accent-blue)]" />
            <span>Replace All</span>
          </button>

          <button
            onClick={onReplaceAllInOpenDocs}
            disabled={!options.findText}
            className={SEARCH_BTN_COMPACT_CLASS}
            title="Replace All in All Opened Tabs"
          >
            <Layers className="w-3.5 h-3.5 shrink-0 text-[var(--accent-purple)]" />
            <span>Replace in All Tabs</span>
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
