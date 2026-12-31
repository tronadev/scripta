import React from "react";
import { ArrowDown, ArrowUp, Bookmark, Trash2, X } from "lucide-react";
import { DropdownMenu } from "../../../shared/components/DropdownMenu";
import type { BookmarkController } from "../../../core/utils/bookmarkUtils";

interface BookmarkMenuItemsProps {
  controller: BookmarkController;
}

export const BookmarkMenuItems: React.FC<BookmarkMenuItemsProps> = ({
  controller,
}) => {
  const bookmarks = controller.getBookmarks();
  const hasBookmarks = bookmarks.length > 0;
  const maxLineDigits = bookmarks.reduce(
    (max, bm) => Math.max(max, String(bm.line).length),
    1,
  );
  const lineLabelMinWidth = `${maxLineDigits + 6}ch`;

  return (
    <>
      <DropdownMenu.Item
        label="Toggle Bookmark"
        icon={<Bookmark className="w-3.5 h-3.5 text-[var(--accent)]" />}
        commandId="file.toggleBookmark"
        onSelect={() => controller.toggleBookmark()}
      />
      <DropdownMenu.Item
        label="Next"
        icon={<ArrowDown className="w-3.5 h-3.5 text-[var(--accent-blue)]" />}
        commandId="file.nextBookmark"
        disabled={!hasBookmarks}
        onSelect={() => controller.nextBookmark()}
      />
      <DropdownMenu.Item
        label="Previous"
        icon={<ArrowUp className="w-3.5 h-3.5 text-[var(--accent-blue)]" />}
        commandId="file.prevBookmark"
        disabled={!hasBookmarks}
        onSelect={() => controller.prevBookmark()}
      />
      <DropdownMenu.Separator />
      <DropdownMenu.Item
        label="Clear All"
        icon={<Trash2 className="w-3.5 h-3.5" />}
        commandId="file.clearBookmarks"
        danger
        disabled={!hasBookmarks}
        onSelect={() => controller.clearBookmarks()}
      />

      {hasBookmarks && (
        <>
          <DropdownMenu.Separator />
          <div className="px-3 py-1 text-[0.625rem] font-semibold uppercase tracking-wider text-[var(--text-muted)] select-none">
            Bookmarked Lines ({bookmarks.length})
          </div>
          <div className="max-h-48 w-full max-w-[340px] overflow-y-auto overflow-x-hidden">
            {bookmarks.map((bm) => (
              <div
                key={`${bm.line}-${bm.pos}`}
                className="group flex items-center w-full min-w-0 hover:bg-[var(--bg-tab-hover)] transition-colors"
              >
                <DropdownMenu.Item
                  label={
                    <span className="flex items-center gap-1.5 min-w-0 max-w-full overflow-hidden">
                      <span
                        style={{ minWidth: lineLabelMinWidth }}
                        className="font-mono font-semibold shrink-0 tabular-nums whitespace-nowrap text-[var(--status-success-text)]"
                      >
                        Line {bm.line}:
                      </span>
                      <span className="truncate">{bm.text}</span>
                    </span>
                  }
                  title={`Line ${bm.line}: ${bm.text}`}
                  onSelect={() => controller.jumpToBookmark(bm.line)}
                  className="flex-1 min-w-0 overflow-hidden hover:bg-transparent pr-1"
                />
                <button
                  type="button"
                  aria-label={`Remove bookmark on line ${bm.line}`}
                  title={`Remove bookmark on line ${bm.line}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    controller.toggleBookmark(bm.line);
                  }}
                  className="mr-1.5 p-1 rounded text-[var(--text-muted)] hover:text-[var(--status-danger-text)] hover:bg-[var(--status-danger-bg)] transition-colors cursor-pointer shrink-0 opacity-70 hover:opacity-100 focus:opacity-100 focus:outline-none"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        </>
      )}
    </>
  );
};
