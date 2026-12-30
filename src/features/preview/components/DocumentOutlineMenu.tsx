import React, { useState, useRef, useEffect } from "react";
import { List } from "lucide-react";
import type { DocumentHeadingItem } from "../hooks/useDocumentScrollSync";

interface DocumentOutlineMenuProps {
  headings: readonly DocumentHeadingItem[];
  onSelectHeading: (id: string, line: number) => void;
}

/**
 * Reusable Table of Contents dropdown shared by Markdown and LaTeX previews.
 */
export const DocumentOutlineMenu: React.FC<DocumentOutlineMenuProps> = ({
  headings,
  onSelectHeading,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    window.addEventListener("mousedown", handleOutside);
    return () => window.removeEventListener("mousedown", handleOutside);
  }, [isOpen]);

  if (headings.length === 0) return null;

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        title="Document outline (Table of Contents)"
        aria-label="Document outline"
        aria-expanded={isOpen}
        className="flex items-center gap-1 px-1.5 py-1 rounded text-[var(--text-muted)] hover:text-[var(--text-highlight)] hover:bg-[var(--bg-surface-elevated)] transition-colors cursor-pointer"
      >
        <List className="w-3.5 h-3.5" />
        <span className="hidden md:inline text-[0.6875rem] font-medium">
          Outline
        </span>
      </button>

      {isOpen && (
        <div
          role="menu"
          aria-label="Table of contents"
          className="absolute right-0 mt-1 w-64 max-h-80 overflow-y-auto py-1 rounded-md bg-[var(--bg-surface-elevated)] border border-[var(--border-color)] shadow-xl z-50 text-xs animate-fade-in"
        >
          <div className="px-3 py-1 text-[0.625rem] font-bold uppercase tracking-wider text-[var(--text-muted)] border-b border-[var(--border-subtle)] mb-1">
            Outline ({headings.length})
          </div>
          {headings.map((h) => {
            const label = h.number ? `${h.number} ${h.text}` : h.text;
            return (
              <button
                key={`${h.id}-${h.line}`}
                type="button"
                role="menuitem"
                onClick={() => {
                  setIsOpen(false);
                  onSelectHeading(h.id, h.line);
                }}
                style={{ paddingLeft: `${0.75 + (h.level - 1) * 0.65}rem` }}
                className="w-full pr-3 py-1.5 text-left truncate text-[var(--text-main)] hover:bg-[var(--bg-tab-hover)] hover:text-[var(--accent)] transition-colors cursor-pointer"
                title={`${label} (Line ${h.line})`}
              >
                {h.number && (
                  <span className="text-[var(--text-muted)] tabular-nums mr-1.5">
                    {h.number}
                  </span>
                )}
                <span>{h.text}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
