import React from "react";
import { List } from "lucide-react";
import { DropdownMenu } from "../../../shared/components/DropdownMenu";
import { useDropdown } from "../../../shared/components/dropdownContext";
import type { DocumentHeadingItem } from "../hooks/useDocumentScrollSync";

interface DocumentOutlineMenuProps {
  headings: readonly DocumentHeadingItem[];
  onSelectHeading: (id: string, line: number) => void;
}

interface OutlineItemButtonProps {
  heading: DocumentHeadingItem;
  onSelectHeading: (id: string, line: number) => void;
}

const OutlineItemButton: React.FC<OutlineItemButtonProps> = ({
  heading,
  onSelectHeading,
}) => {
  const { close, isMobile } = useDropdown();
  const label = heading.number
    ? `${heading.number} ${heading.text}`
    : heading.text;

  return (
    <button
      type="button"
      role="menuitem"
      onClick={() => {
        close();
        onSelectHeading(heading.id, heading.line);
      }}
      style={{ paddingLeft: `${0.75 + (heading.level - 1) * 0.65}rem` }}
      className={`w-full pr-3 text-left truncate text-[var(--text-main)] hover:bg-[var(--bg-tab-hover)] hover:text-[var(--accent)] active:bg-[var(--bg-tab-hover)] transition-colors cursor-pointer ${
        isMobile ? "py-2.5 min-h-[40px] text-[0.8125rem]" : "py-1.5 text-xs"
      }`}
      title={`${label} (Line ${heading.line})`}
    >
      {heading.number && (
        <span className="text-[var(--text-muted)] tabular-nums mr-1.5">
          {heading.number}
        </span>
      )}
      <span>{heading.text}</span>
    </button>
  );
};

/**
 * Reusable Table of Contents dropdown shared by Markdown and LaTeX previews.
 * Renders as a portaled popover on desktop and a light-backdrop bottom sheet on mobile.
 */
export const DocumentOutlineMenu: React.FC<DocumentOutlineMenuProps> = ({
  headings,
  onSelectHeading,
}) => {
  if (headings.length === 0) return null;

  return (
    <DropdownMenu
      align="right"
      scrollable
      maxHeight={320}
      mobilePresentation="sheet"
      mobileTitle={`Outline (${headings.length})`}
      mobileBackdrop="light"
      className="w-64"
      trigger={
        <button
          type="button"
          title="Document outline (Table of Contents)"
          aria-label="Document outline"
          className="flex items-center gap-1 px-1.5 py-1 rounded text-[var(--text-muted)] hover:text-[var(--text-highlight)] hover:bg-[var(--bg-surface-elevated)] transition-colors cursor-pointer"
        >
          <List className="w-3.5 h-3.5" />
          <span className="hidden md:inline text-[0.6875rem] font-medium">
            Outline
          </span>
        </button>
      }
    >
      <DropdownMenu.Label className="hidden md:block border-b border-[var(--border-subtle)] mb-1">
        Outline ({headings.length})
      </DropdownMenu.Label>
      {headings.map((h) => (
        <OutlineItemButton
          key={`${h.id}-${h.line}`}
          heading={h}
          onSelectHeading={onSelectHeading}
        />
      ))}
    </DropdownMenu>
  );
};
