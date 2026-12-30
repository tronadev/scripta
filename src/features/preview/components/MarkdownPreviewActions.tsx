import React from "react";
import { Link2, Unlink2, Download } from "lucide-react";
import type { MarkdownScrollSyncMode } from "../../../core/types/file.types";
import type { DocumentHeadingItem } from "../hooks/useDocumentScrollSync";
import { DocumentOutlineMenu } from "./DocumentOutlineMenu";

interface MarkdownPreviewActionsProps {
  headings: DocumentHeadingItem[];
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
  const isSyncActive = syncMode !== "off";

  return (
    <div className="flex items-center gap-1">
      <DocumentOutlineMenu
        headings={headings}
        onSelectHeading={onSelectHeading}
      />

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
