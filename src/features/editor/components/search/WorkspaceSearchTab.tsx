import React from "react";
import { FolderSearch, FileText, Eraser, Replace } from "lucide-react";
import type {
  SearchOptions,
  WorkspaceMatchResult,
  SearchMatch,
} from "../../services/searchService";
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

interface WorkspaceSearchTabProps {
  options: SearchOptions;
  onChangeOptions: (opts: SearchOptions) => void;
  onSearchWorkspace: () => void;
  onClearResults: () => void;
  onSwitchToReplace: () => void;
  results: WorkspaceMatchResult[];
  openTabCount: number;
  onSelectResult: (tabId: string, line: number, from: number, to: number) => void;
}

export const WorkspaceSearchTab: React.FC<WorkspaceSearchTabProps> = ({
  options,
  onChangeOptions,
  onSearchWorkspace,
  onClearResults,
  onSwitchToReplace,
  results,
  openTabCount,
  onSelectResult,
}) => {
  const totalMatches = results.reduce(
    (acc, item) => acc + item.matches.length,
    0,
  );

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      onSearchWorkspace();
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
              placeholder="Search open workspace tabs..."
              className={SEARCH_INPUT_CLASS}
              autoFocus
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <label className={SEARCH_LABEL_CLASS}>Include files:</label>
              <input
                type="text"
                value={options.tabFilters || ""}
                onChange={(e) =>
                  onChangeOptions({ ...options, tabFilters: e.target.value })
                }
                onKeyDown={handleKeyDown}
                placeholder="*.md, *.ts"
                className={SEARCH_INPUT_CLASS}
              />
            </div>

            <div>
              <label className={SEARCH_LABEL_CLASS}>Exclude:</label>
              <input
                type="text"
                value={options.excludeFilters || ""}
                onChange={(e) =>
                  onChangeOptions({ ...options, excludeFilters: e.target.value })
                }
                onKeyDown={handleKeyDown}
                placeholder="*.min.js, *.log"
                className={SEARCH_INPUT_CLASS}
              />
            </div>
          </div>

          <p className="text-[0.625rem] text-[var(--text-subtle)]">
            Scope: {openTabCount} open tab{openTabCount === 1 ? "" : "s"} in workspace
          </p>
        </div>

        {/* Action Buttons Column */}
        <div className={SEARCH_ACTIONS_COL_CLASS}>
          <button
            onClick={onSearchWorkspace}
            disabled={!options.findText}
            className={SEARCH_BTN_PRIMARY_CLASS}
          >
            <FolderSearch className="w-3.5 h-3.5 shrink-0" />
            <span>Find All</span>
          </button>

          <button
            onClick={onClearResults}
            disabled={results.length === 0}
            className={SEARCH_BTN_SECONDARY_CLASS}
          >
            <Eraser className="w-3.5 h-3.5 shrink-0 text-[var(--status-danger-text)]" />
            <span>Clear Results</span>
          </button>

          <div
            className={SEARCH_ACTION_DIVIDER_CLASS}
            role="separator"
            aria-hidden="true"
          />

          <button
            onClick={onSwitchToReplace}
            disabled={!options.findText}
            className={SEARCH_BTN_COMPACT_CLASS}
            title="Switch to Replace tab with current query"
          >
            <Replace className="w-3.5 h-3.5 shrink-0 text-[var(--accent-blue)]" />
            <span>Replace in Tabs</span>
          </button>
        </div>
      </div>

      <SearchOptionsPanel
        options={options}
        onChange={onChangeOptions}
        showInSelection={false}
      />

      {/* Results View */}
      {results.length > 0 && (
        <div className="pt-3 mt-3 border-t border-[var(--border-subtle)] space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[var(--text-highlight)]">
              Results: {totalMatches} match{totalMatches === 1 ? "" : "es"} across{" "}
              {results.length} tab{results.length === 1 ? "" : "s"}
            </span>
          </div>

          <div className="max-h-48 overflow-y-auto space-y-2 pr-1 border border-[var(--border-color)] rounded p-2 bg-[var(--bg-app)]/60 text-xs">
            {results.map((res) => (
              <div key={res.tabId} className="space-y-1">
                <div className="flex items-center gap-1.5 font-semibold text-[var(--accent)] text-[0.6875rem] sticky top-0 bg-[var(--bg-surface)] px-1.5 py-0.5 rounded-xs border border-[var(--border-subtle)]">
                  <FileText className="w-3.5 h-3.5 text-[var(--accent-yellow)]" />
                  <span>{res.tabName}</span>
                  <span className="text-[0.625rem] text-[var(--text-muted)] font-normal">
                    ({res.matches.length})
                  </span>
                </div>

                <div className="space-y-0.5 pl-3">
                  {res.matches.map((m: SearchMatch, idx: number) => (
                    <button
                      key={idx}
                      onClick={() =>
                        onSelectResult(res.tabId, m.line, m.from, m.to)
                      }
                      className="w-full text-left font-mono text-[0.6875rem] px-1.5 py-1 rounded hover:bg-[var(--bg-tab-hover)] text-[var(--text-muted)] hover:text-[var(--text-main)] flex items-baseline gap-2 transition-colors cursor-pointer"
                    >
                      <span className="text-[var(--text-subtle)] text-[0.625rem] w-6 shrink-0 text-right">
                        :{m.line}
                      </span>
                      <span className="truncate">{m.lineText}</span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
