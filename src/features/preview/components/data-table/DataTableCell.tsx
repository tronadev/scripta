import React, { useEffect, useRef } from "react";
import {
  analyzeCellValue,
  splitHighlightSegments,
} from "../../services/tableCellFormat";

export interface DataTableCellProps {
  value: unknown;
  searchQuery: string;
  inferCellTypes: boolean;
  isEditing: boolean;
  editValue: string;
  onEditValueChange: (value: string) => void;
  onCommitEdit: () => void;
  onCancelEdit: () => void;
}

function renderHighlighted(text: string, query: string): React.ReactNode {
  if (!query.trim()) return text;
  const segments = splitHighlightSegments(text, query);
  if (segments.length === 1 && !segments[0].match) return text;

  return segments.map((seg, idx) =>
    seg.match ? (
      <mark
        key={idx}
        className="bg-[var(--accent)]/25 text-[var(--text-highlight)] rounded-[2px] px-0.5"
      >
        {seg.text}
      </mark>
    ) : (
      <React.Fragment key={idx}>{seg.text}</React.Fragment>
    ),
  );
}

/**
 * Pure cell renderer supporting view-only semantic type highlighting,
 * search-query match highlighting, and inline text editing.
 */
export const DataTableCell: React.FC<DataTableCellProps> = ({
  value,
  searchQuery,
  inferCellTypes,
  isEditing,
  editValue,
  onEditValueChange,
  onCommitEdit,
  onCancelEdit,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing]);

  if (isEditing) {
    return (
      <input
        ref={inputRef}
        type="text"
        value={editValue}
        onChange={(e) => onEditValueChange(e.target.value)}
        onBlur={onCommitEdit}
        onKeyDown={(e) => {
          if (e.key === "Enter") onCommitEdit();
          if (e.key === "Escape") onCancelEdit();
        }}
        className="w-full px-1.5 py-0.5 text-xs font-mono rounded bg-[var(--bg-app)] border border-[var(--accent)] text-[var(--text-main)] outline-none shadow-xs"
      />
    );
  }

  const analyzed = analyzeCellValue(value, {
    inferStringTypes: inferCellTypes,
  });

  switch (analyzed.kind) {
    case "empty":
      return (
        <span className="text-[var(--text-subtle)] font-mono text-xs select-none">
          —
        </span>
      );

    case "nullish":
      return (
        <span className="text-[var(--text-subtle)] italic font-mono text-xs">
          {renderHighlighted(analyzed.displayText ?? "", searchQuery)}
        </span>
      );

    case "boolean":
      return (
        <span
          style={
            analyzed.boolValue
              ? {
                  backgroundColor: "var(--status-success-bg)",
                  borderColor: "var(--status-success-border)",
                  color: "var(--status-success-text)",
                }
              : {
                  backgroundColor: "var(--status-danger-bg)",
                  borderColor: "var(--status-danger-border)",
                  color: "var(--status-danger-text)",
                }
          }
          className="inline-flex items-center px-1.5 py-0.5 rounded text-[0.6875rem] font-semibold border"
        >
          {renderHighlighted(
            analyzed.displayText ?? (analyzed.boolValue ? "true" : "false"),
            searchQuery,
          )}
        </span>
      );

    case "number":
      return (
        <span
          className="font-mono tabular-nums text-xs"
          style={{ color: "var(--status-warning-text)" }}
        >
          {renderHighlighted(analyzed.displayText ?? "", searchQuery)}
        </span>
      );

    case "primitive":
      return (
        <span className="text-xs text-[var(--text-main)] break-words">
          {renderHighlighted(analyzed.displayText ?? "", searchQuery)}
        </span>
      );

    case "shallow-array":
      return (
        <div className="flex flex-wrap items-center gap-1">
          {analyzed.items?.map((item, idx) => {
            const label =
              typeof item === "object" ? JSON.stringify(item) : String(item);
            return (
              <span
                key={idx}
                className="px-1.5 py-0.5 rounded bg-[var(--bg-surface-elevated)] border border-[var(--border-color)] text-[0.6875rem] font-mono text-[var(--text-main)]"
              >
                {renderHighlighted(label, searchQuery)}
              </span>
            );
          })}
        </div>
      );

    case "shallow-object":
      return (
        <div className="flex flex-wrap items-center gap-1">
          {analyzed.entries?.map(([k, v]) => {
            const valStr =
              typeof v === "object" ? JSON.stringify(v) : String(v);
            return (
              <span
                key={k}
                className="px-1.5 py-0.5 rounded bg-[var(--bg-surface-elevated)] border border-[var(--border-color)] text-[0.625rem] font-mono text-[var(--text-main)]"
                title={`${k}: ${valStr}`}
              >
                <strong className="text-[var(--text-muted)] font-normal">
                  {k}:
                </strong>{" "}
                {renderHighlighted(valStr, searchQuery)}
              </span>
            );
          })}
        </div>
      );

    case "complex":
      return (
        <span
          className="px-1.5 py-0.5 rounded bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-[0.6875rem] font-mono text-[var(--text-muted)] cursor-help"
          title={JSON.stringify(analyzed.raw, null, 2)}
        >
          {analyzed.displayText}
        </span>
      );
  }
};
