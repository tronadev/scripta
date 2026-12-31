import React from "react";
import {
  Download,
  FileText,
  Hash,
  Link2,
  SlidersHorizontal,
  Type,
  Unlink2,
} from "lucide-react";
import { DropdownMenu } from "../../../shared/components/DropdownMenu";
import { DocumentOutlineMenu } from "./DocumentOutlineMenu";
import type {
  LatexFontFamily,
  LatexHeadingItem,
  LatexPaperLayout,
  LatexScrollSyncMode,
} from "../services/latex/latexTypes";

interface LatexPreviewActionsProps {
  headings: readonly LatexHeadingItem[];
  syncMode: LatexScrollSyncMode;
  numberSections: boolean;
  numberEquations: boolean;
  paperLayout: LatexPaperLayout;
  fontFamily: LatexFontFamily;
  onSelectHeading: (id: string, line: number) => void;
  onToggleSync: () => void;
  onExportHtml: () => void;
  onToggleNumberSections: () => void;
  onToggleNumberEquations: () => void;
  onChangePaperLayout: (layout: LatexPaperLayout) => void;
  onChangeFontFamily: (font: LatexFontFamily) => void;
}

const SYNC_MODE_LABEL: Record<LatexScrollSyncMode, string> = {
  bidirectional: "2-Way Sync",
  "editor-to-preview": "Editor → Preview",
  off: "Sync Off",
};

/**
 * Header action bar for LaTeX preview:
 * [Outline] [Sync toggle] [Export HTML] [Hover Options icon] (followed by Print).
 */
export const LatexPreviewActions: React.FC<LatexPreviewActionsProps> = ({
  headings,
  syncMode,
  numberSections,
  numberEquations,
  paperLayout,
  fontFamily,
  onSelectHeading,
  onToggleSync,
  onExportHtml,
  onToggleNumberSections,
  onToggleNumberEquations,
  onChangePaperLayout,
  onChangeFontFamily,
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

      <DropdownMenu
        align="right"
        openOnHover
        mobilePresentation="sheet"
        mobileTitle="LaTeX Options"
        mobileBackdrop="light"
        className="min-w-[205px]"
        trigger={
          <button
            type="button"
            title="LaTeX options"
            aria-label="LaTeX Options"
            className="p-1 rounded text-[var(--accent)] hover:bg-[var(--bg-surface-elevated)] transition-colors cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
          </button>
        }
      >
        <DropdownMenu.Item
          label="Number Sections"
          icon={<Hash className="w-3.5 h-3.5 text-[var(--accent)]" />}
          checked={numberSections}
          onSelect={onToggleNumberSections}
        />
        <DropdownMenu.Item
          label="Number Equations"
          icon={<Hash className="w-3.5 h-3.5 text-[var(--accent-blue)]" />}
          checked={numberEquations}
          onSelect={onToggleNumberEquations}
        />

        <DropdownMenu.Separator />

        <DropdownMenu.Sub
          label="Paper Layout"
          icon={<FileText className="w-3.5 h-3.5 text-[var(--text-muted)]" />}
          alignGutter
        >
          <DropdownMenu.Item
            label="Academic Paper"
            checked={paperLayout === "paper"}
            onSelect={() => onChangePaperLayout("paper")}
          />
          <DropdownMenu.Item
            label="Full Width"
            checked={paperLayout === "full"}
            onSelect={() => onChangePaperLayout("full")}
          />
        </DropdownMenu.Sub>

        <DropdownMenu.Sub
          label="Typography"
          icon={<Type className="w-3.5 h-3.5 text-[var(--text-muted)]" />}
          alignGutter
        >
          <DropdownMenu.Item
            label="Serif (Academic)"
            checked={fontFamily === "serif"}
            onSelect={() => onChangeFontFamily("serif")}
          />
          <DropdownMenu.Item
            label="Sans-serif"
            checked={fontFamily === "sans"}
            onSelect={() => onChangeFontFamily("sans")}
          />
        </DropdownMenu.Sub>
      </DropdownMenu>
    </div>
  );
};
