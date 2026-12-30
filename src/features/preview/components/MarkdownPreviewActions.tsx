import React, { useState, useRef, useEffect } from "react";
import { List, Link2, Unlink2, Download } from "lucide-react";
import type { MarkdownScrollSyncMode } from "../../../core/types/file.types";
import type { MarkdownHeadingItem } from "../services/markdownPipeline";

interface MarkdownPreviewActionsProps {
  headings: MarkdownHeadingItem[];
  syncMode: MarkdownScrollSyncMode;
  onToggleSync: () => void;
  onSelectHeading: (id: string, line: number) => void;
  onExportHtml: () => void;
}

const SYNC_MODE_LABEL: Record<MarkdownScrollSyncMode, string> = {
  bidirectional: "2-Way Sync",
  "editor-to-preview": "Editor → Preview",
  off: "Sync Off",
};

export const MarkdownPreviewActions: React.FC<MarkdownPreviewActionsProps> = ({
  headings,
  syncMode,
  onToggleSync,
  onSelectHeading,
  onExportHtml,
}) => {
  const [isTocOpen, setIsTocOpen] = useState(false);
  const tocRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isTocOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (tocRef.current && !tocRef.current.contains(e.target as Node)) {
        setIsTocOpen(false);
      }
    };
    window.addEventListener("mousedown", handleOutside);
    return () => window.removeEventListener("mousedown", handleOutside);
  }, [isTocOpen]);

  const isSyncActive = syncMode !== "off";

  return (
    <div className="flex items-center gap-1">
      {headings.length > 0 && (
        <div className="relative" ref={tocRef}>
          <button
            type="button"
            onClick={() => setIsTocOpen((prev) => !prev)}
            title="Document outline (Table of Contents)"
            aria-label="Document outline"
            aria-expanded={isTocOpen}
            className="flex items-center gap-1 px-1.5 py-1 rounded text-[var(--text-muted)] hover:text-[var(--text-highlight)] hover:bg-[var(--bg-surface-elevated)] transition-colors cursor-pointer"
          >
            <List className="w-3.5 h-3.5" />
            <span className="hidden md:inline text-[0.6875rem] font-medium">
              Outline
            </span>
          </button>

          {isTocOpen && (
            <div
              role="menu"
              aria-label="Table of contents"
              className="absolute right-0 mt-1 w-64 max-h-80 overflow-y-auto py-1 rounded-md bg-[var(--bg-surface-elevated)] border border-[var(--border-color)] shadow-xl z-50 text-xs animate-fade-in"
            >
              <div className="px-3 py-1 text-[0.625rem] font-bold uppercase tracking-wider text-[var(--text-muted)] border-b border-[var(--border-subtle)] mb-1">
                Outline ({headings.length})
              </div>
              {headings.map((h) => (
                <button
                  key={`${h.id}-${h.line}`}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setIsTocOpen(false);
                    onSelectHeading(h.id, h.line);
                  }}
                  style={{ paddingLeft: `${0.75 + (h.level - 1) * 0.65}rem` }}
                  className="w-full pr-3 py-1.5 text-left truncate text-[var(--text-main)] hover:bg-[var(--bg-tab-hover)] hover:text-[var(--accent)] transition-colors cursor-pointer"
                  title={`${h.text} (Line ${h.line})`}
                >
                  {h.text}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <button
        type="button"
        onClick={onToggleSync}
        title={`Position sync: ${SYNC_MODE_LABEL[syncMode]} (click to toggle)`}
        aria-label={`Toggle scroll sync (currently ${SYNC_MODE_LABEL[syncMode]})`}
        aria-pressed={isSyncActive}
        className={`flex items-center gap-1 px-1.5 py-1 rounded transition-colors cursor-pointer ${
          isSyncActive
            ? "text-[var(--accent)] hover:bg-[var(--bg-surface-elevated)]"
            : "text-[var(--text-muted)] hover:text-[var(--text-highlight)] hover:bg-[var(--bg-surface-elevated)]"
        }`}
      >
        {isSyncActive ? (
          <Link2 className="w-3.5 h-3.5" />
        ) : (
          <Unlink2 className="w-3.5 h-3.5" />
        )}
      </button>

      <button
        type="button"
        onClick={onExportHtml}
        title="Export standalone HTML"
        aria-label="Export HTML"
        className="flex items-center gap-1 px-1.5 py-1 rounded text-[var(--text-muted)] hover:text-[var(--text-highlight)] hover:bg-[var(--bg-surface-elevated)] transition-colors cursor-pointer"
      >
        <Download className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
