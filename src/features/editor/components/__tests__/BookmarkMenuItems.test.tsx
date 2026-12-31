import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { DropdownMenu } from "../../../../shared/components/DropdownMenu";
import { BookmarkMenuItems } from "../BookmarkMenuItems";
import type { BookmarkController } from "../../../../core/utils/bookmarkUtils";

function makeController(
  overrides: Partial<BookmarkController> = {},
): BookmarkController {
  return {
    toggleBookmark: vi.fn(),
    nextBookmark: vi.fn(),
    prevBookmark: vi.fn(),
    clearBookmarks: vi.fn(),
    jumpToBookmark: vi.fn(),
    getBookmarks: () => [],
    ...overrides,
  };
}

function renderOpenMenu(controller: BookmarkController) {
  render(
    <DropdownMenu trigger={<span>Open</span>}>
      <BookmarkMenuItems controller={controller} />
    </DropdownMenu>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Open" }));
}

describe("BookmarkMenuItems", () => {
  it("disables Next, Previous, and Clear All when there are no bookmarks", () => {
    renderOpenMenu(makeController({ getBookmarks: () => [] }));

    expect(
      screen.getByRole("menuitem", { name: /Toggle Bookmark/i }),
    ).toBeEnabled();
    expect(screen.getByRole("menuitem", { name: /Next/i })).toBeDisabled();
    expect(screen.getByRole("menuitem", { name: /Previous/i })).toBeDisabled();
    expect(screen.getByRole("menuitem", { name: /Clear All/i })).toBeDisabled();
    expect(screen.queryByText(/Bookmarked Lines/i)).not.toBeInTheDocument();
  });

  it("jumps when clicking a bookmark row and removes only when clicking its remove button", () => {
    const jumpToBookmark = vi.fn();
    const toggleBookmark = vi.fn();
    renderOpenMenu(
      makeController({
        jumpToBookmark,
        toggleBookmark,
        getBookmarks: () => [
          { line: 7, pos: 42, text: "A very long bookmarked line text" },
          { line: 15, pos: 120, text: "Second bookmark" },
        ],
      }),
    );

    expect(screen.getByText("Bookmarked Lines (2)")).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: /Next/i })).toBeEnabled();
    expect(screen.getByRole("menuitem", { name: /Previous/i })).toBeEnabled();
    expect(screen.getByRole("menuitem", { name: /Clear All/i })).toBeEnabled();

    // Quick-remove button does not trigger jumpToBookmark
    fireEvent.click(
      screen.getByRole("button", { name: "Remove bookmark on line 7" }),
    );
    expect(toggleBookmark).toHaveBeenCalledWith(7);
    expect(jumpToBookmark).not.toHaveBeenCalled();

    // Clicking the menu row triggers jumpToBookmark
    fireEvent.click(screen.getByRole("menuitem", { name: /Line 15:/i }));
    expect(jumpToBookmark).toHaveBeenCalledWith(15);
  });
});
