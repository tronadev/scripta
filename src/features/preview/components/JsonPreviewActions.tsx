import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowDownAZ,
  Braces,
  Check,
  Code2,
  Copy,
  Database,
  Download,
  Eye,
  Hash,
  ListOrdered,
  Maximize2,
  Minimize2,
  Palette,
  Search,
  SlidersHorizontal,
  Table as TableIcon,
  X,
} from "lucide-react";
import type { JsonTheme } from "../../../core/types/file.types";
import {
  JSON_THEME_DEFINITIONS,
  JSON_THEME_KEYS,
} from "../../../core/constants/jsonThemes";
import { DropdownMenu } from "../../../shared/components/DropdownMenu";
import { triggerFileDownload } from "../../../core/utils/downloadUtils";
import { tableToCsv } from "../services/csvParser";
import type { TableCandidate } from "../services/jsonTableUtils";

export interface JsonPreviewActionsProps {
  viewMode: "tree" | "table";
  isTableCompatible: boolean;
  candidates: readonly TableCandidate[];
  activeCandidateIndex: number;
  searchQuery: string;
  fileBaseName: string;
  isReadOnly: boolean;
  jsonTheme: JsonTheme;
  showArrayIndices: boolean;
  showItemCounts: boolean;
  sortKeysView: boolean;
  onChangeViewMode: (mode: "tree" | "table") => void;
  onSelectCandidate: (index: number) => void;
  onSearchQueryChange: (query: string) => void;
  onExpandAll: () => void;
  onCollapseAll: () => void;
  onCopyPrettyJson: () => Promise<boolean> | boolean | void;
  onCopyMinifiedJson: () => Promise<boolean> | boolean | void;
  onChangeTheme: (theme: JsonTheme) => void;
  onToggleArrayIndices: () => void;
  onToggleItemCounts: () => void;
  onToggleSortKeysView: () => void;
  onFormatJson: () => void;
  onMinifyJson: () => void;
  onSortJsonKeys: () => void;
}

/**
 * Compact header toolbar for JSON Preview (Tree & Table modes).
 * Consolidates dataset selection, copy/export, theme, display toggles, and
 * document transforms into a single Options dropdown matching Mermaid/SVG UX.
 */
export const JsonPreviewActions: React.FC<JsonPreviewActionsProps> = ({
  viewMode,
  isTableCompatible,
  candidates,
  activeCandidateIndex,
  searchQuery,
  fileBaseName,
  isReadOnly,
  jsonTheme,
  showArrayIndices,
  showItemCounts,
  sortKeysView,
  onChangeViewMode,
  onSelectCandidate,
  onSearchQueryChange,
  onExpandAll,
  onCollapseAll,
  onCopyPrettyJson,
  onCopyMinifiedJson,
  onChangeTheme,
  onToggleArrayIndices,
  onToggleItemCounts,
  onToggleSortKeysView,
  onFormatJson,
  onMinifyJson,
  onSortJsonKeys,
}) => {
  const [feedback, setFeedback] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const flashFeedback = useCallback((label: string) => {
    setFeedback(label);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setFeedback(null), 1600);
  }, []);

  const activeCandidate = candidates[activeCandidateIndex] ?? candidates[0];

  const handleCopyCsv = useCallback(async () => {
    if (!activeCandidate) return;
    try {
      const csv = tableToCsv(
        activeCandidate.columns,
        activeCandidate.rows,
        ",",
      );
      await navigator.clipboard.writeText(csv);
      flashFeedback("csv");
    } catch {
      // Clipboard unavailable
    }
  }, [activeCandidate, flashFeedback]);

  const handleDownloadCsv = useCallback(() => {
    if (!activeCandidate) return;
    const csv = tableToCsv(activeCandidate.columns, activeCandidate.rows, ",");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    triggerFileDownload(blob, `${fileBaseName}_${activeCandidate.title}.csv`);
  }, [activeCandidate, fileBaseName]);

  const handleCopyPretty = useCallback(async () => {
    const ok = await onCopyPrettyJson();
    if (ok !== false) flashFeedback("pretty");
  }, [onCopyPrettyJson, flashFeedback]);

  const handleCopyMinified = useCallback(async () => {
    const ok = await onCopyMinifiedJson();
    if (ok !== false) flashFeedback("minified");
  }, [onCopyMinifiedJson, flashFeedback]);

  return (
    <div className="flex items-center gap-1 select-none">
      {/* Compact Search Input (Tree or Table) */}
      <div className="relative flex items-center min-w-[96px] max-w-[128px] md:max-w-[156px] select-text">
        <Search className="absolute left-2 w-3 h-3 text-[var(--text-subtle)] pointer-events-none select-none" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchQueryChange(e.target.value)}
          placeholder={viewMode === "table" ? "Filter rows..." : "Search tree..."}
          aria-label={viewMode === "table" ? "Filter table rows" : "Search JSON tree"}
          className={`w-full pl-6 ${searchQuery ? "pr-5" : "pr-2"} py-0.5 text-[0.6875rem] rounded bg-[var(--bg-surface-elevated)] border border-[var(--border-color)] text-[var(--text-main)] placeholder-[var(--text-subtle)] focus:outline-none focus:border-[var(--accent)] transition-colors select-text`}
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => onSearchQueryChange("")}
            aria-label="Clear search"
            className="absolute right-1 p-0.5 text-[var(--text-subtle)] hover:text-[var(--text-highlight)] cursor-pointer"
          >
            <X className="w-2.5 h-2.5" />
          </button>
        )}
      </div>

      {/* Tree Expand / Collapse Icon-Only Controls */}
      {viewMode === "tree" && (
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={onExpandAll}
            className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-highlight)] hover:bg-[var(--bg-surface-elevated)] transition-colors cursor-pointer"
            title="Expand All"
            aria-label="Expand All"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onCollapseAll}
            className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-highlight)] hover:bg-[var(--bg-surface-elevated)] transition-colors cursor-pointer"
            title="Collapse All"
            aria-label="Collapse All"
          >
            <Minimize2 className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Icon-only Segmented Pill: Tree <-> Table */}
      {isTableCompatible && (
        <div
          className="flex items-center rounded-md p-0.5 bg-[var(--bg-surface-elevated)] border border-[var(--border-color)] ml-0.5"
          role="group"
          aria-label="JSON view mode"
        >
          <button
            type="button"
            onClick={() => onChangeViewMode("tree")}
            className={`p-0.5 rounded transition-colors cursor-pointer ${
              viewMode === "tree"
                ? "bg-[var(--bg-app)] text-[var(--accent-yellow)] shadow-xs"
                : "text-[var(--text-muted)] hover:text-[var(--text-main)]"
            }`}
            title="JSON Tree View"
            aria-label="JSON Tree View"
            aria-pressed={viewMode === "tree"}
          >
            <Braces className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onChangeViewMode("table")}
            className={`p-0.5 rounded transition-colors cursor-pointer ${
              viewMode === "table"
                ? "bg-[var(--bg-app)] text-[var(--accent)] shadow-xs"
                : "text-[var(--text-muted)] hover:text-[var(--accent)]"
            }`}
            title="Switch to Table View"
            aria-label="Switch to Table View"
            aria-pressed={viewMode === "table"}
          >
            <TableIcon className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Unified Options Dropdown (matching Mermaid / SVG header pattern) */}
      <DropdownMenu
        align="right"
        openOnHover
        mobilePresentation="sheet"
        mobileTitle="JSON Options"
        mobileBackdrop="light"
        className="min-w-[210px]"
        trigger={
          <button
            type="button"
            title="JSON options"
            aria-label="JSON Options"
            className="p-1 rounded text-[var(--accent)] hover:bg-[var(--bg-surface-elevated)] transition-colors cursor-pointer"
          >
            {feedback ? (
              <Check className="w-3.5 h-3.5 text-[var(--accent)]" />
            ) : (
              <SlidersHorizontal className="w-3.5 h-3.5" />
            )}
          </button>
        }
      >
        {/* Table Dataset Submenu */}
        {viewMode === "table" && candidates.length > 1 && (
          <>
            <DropdownMenu.Sub
              label={`Dataset (${activeCandidate?.title ?? ""})`}
              icon={<Database className="w-3.5 h-3.5 text-[var(--accent)]" />}
              alignGutter
            >
              {candidates.map((c, idx) => (
                <DropdownMenu.Item
                  key={c.id}
                  label={`${c.title} (${c.totalRows})`}
                  checked={activeCandidateIndex === idx}
                  onSelect={() => onSelectCandidate(idx)}
                />
              ))}
            </DropdownMenu.Sub>
            <DropdownMenu.Separator />
          </>
        )}

        {/* Copy & Export Submenu */}
        <DropdownMenu.Sub
          label="Copy & Export"
          icon={<Copy className="w-3.5 h-3.5 text-[var(--accent-blue)]" />}
          alignGutter
        >
          {viewMode === "table" && activeCandidate && (
            <>
              <DropdownMenu.Item
                label={feedback === "csv" ? "Copied CSV" : "Copy as CSV"}
                icon={
                  feedback === "csv" ? (
                    <Check className="w-3.5 h-3.5 text-[var(--accent)]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-[var(--accent)]" />
                  )
                }
                onSelect={() => {
                  void handleCopyCsv();
                }}
              />
              <DropdownMenu.Item
                label="Export .csv"
                icon={<Download className="w-3.5 h-3.5 text-[var(--accent)]" />}
                onSelect={handleDownloadCsv}
              />
              <DropdownMenu.Separator />
            </>
          )}
          <DropdownMenu.Item
            label={
              feedback === "pretty"
                ? "Copied Formatted JSON"
                : "Copy Formatted JSON"
            }
            icon={
              feedback === "pretty" ? (
                <Check className="w-3.5 h-3.5 text-[var(--accent)]" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-[var(--text-muted)]" />
              )
            }
            onSelect={() => {
              void handleCopyPretty();
            }}
          />
          <DropdownMenu.Item
            label={
              feedback === "minified"
                ? "Copied Minified JSON"
                : "Copy Minified JSON"
            }
            icon={
              feedback === "minified" ? (
                <Check className="w-3.5 h-3.5 text-[var(--accent)]" />
              ) : (
                <Minimize2 className="w-3.5 h-3.5 text-[var(--text-muted)]" />
              )
            }
            onSelect={() => {
              void handleCopyMinified();
            }}
          />
        </DropdownMenu.Sub>

        {/* Tree Display Options */}
        {viewMode === "tree" && (
          <>
            <DropdownMenu.Sub
              label="Syntax Theme"
              icon={<Palette className="w-3.5 h-3.5 text-[var(--accent-yellow)]" />}
              alignGutter
            >
              {JSON_THEME_KEYS.map((key) => {
                const def = JSON_THEME_DEFINITIONS[key];
                return (
                  <DropdownMenu.Item
                    key={key}
                    label={def.name}
                    icon={
                      <span
                        className="w-2.5 h-2.5 rounded-full inline-block shrink-0"
                        style={{ backgroundColor: def.swatch }}
                      />
                    }
                    checked={jsonTheme === key}
                    onSelect={() => onChangeTheme(key)}
                  />
                );
              })}
            </DropdownMenu.Sub>
            <DropdownMenu.Sub
              label="Tree Display"
              icon={<Eye className="w-3.5 h-3.5 text-[var(--accent-purple)]" />}
              alignGutter
            >
              <DropdownMenu.Item
                label="Show Item Counts"
                icon={<Hash className="w-3.5 h-3.5 text-[var(--text-muted)]" />}
                checked={showItemCounts}
                onSelect={onToggleItemCounts}
              />
              <DropdownMenu.Item
                label="Show Array Indices"
                icon={
                  <ListOrdered className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                }
                checked={showArrayIndices}
                onSelect={onToggleArrayIndices}
              />
              <DropdownMenu.Item
                label="Sort Keys (View Only)"
                icon={
                  <ArrowDownAZ className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                }
                checked={sortKeysView}
                onSelect={onToggleSortKeysView}
              />
            </DropdownMenu.Sub>
          </>
        )}

        <DropdownMenu.Separator />

        {/* Document Transforms */}
        <DropdownMenu.Item
          label="Format JSON"
          icon={<Code2 className="w-3.5 h-3.5 text-[var(--accent-purple)]" />}
          disabled={isReadOnly}
          onSelect={onFormatJson}
        />
        <DropdownMenu.Item
          label="Minify JSON"
          icon={<Minimize2 className="w-3.5 h-3.5 text-[var(--text-muted)]" />}
          disabled={isReadOnly}
          onSelect={onMinifyJson}
        />
        <DropdownMenu.Item
          label="Sort Keys (A → Z)"
          icon={<ArrowDownAZ className="w-3.5 h-3.5 text-[var(--accent-blue)]" />}
          disabled={isReadOnly}
          onSelect={onSortJsonKeys}
        />
      </DropdownMenu>
    </div>
  );
};
