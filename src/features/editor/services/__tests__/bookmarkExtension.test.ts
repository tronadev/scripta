import { describe, it, expect, afterEach } from "vitest";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import {
  areBookmarkArraysEqual,
  bookmarkStateField,
  clearAllBookmarks,
  getBookmarkLineNumbers,
  getBookmarkedLines,
  getBookmarksFromContent,
  jumpToNextBookmark,
  jumpToPrevBookmark,
  normalizeBookmarkLines,
  setBookmarksEffect,
  toggleBookmarkAtCursor,
  toggleBookmarkEffect,
} from "../bookmarkExtension";

describe("bookmarkExtension", () => {
  const views: EditorView[] = [];

  const mountView = (doc: string) => {
    const parent = document.createElement("div");
    document.body.appendChild(parent);
    const view = new EditorView({
      state: EditorState.create({
        doc,
        extensions: [bookmarkStateField],
      }),
      parent,
    });
    views.push(view);
    return view;
  };

  afterEach(() => {
    while (views.length > 0) {
      const v = views.pop()!;
      v.dom.parentElement?.remove();
      v.destroy();
    }
  });

  it("normalizes and compares bookmark line arrays", () => {
    expect(normalizeBookmarkLines([5, 2, 5, 0, -1, 2.5, 3])).toEqual([2, 3, 5]);
    expect(normalizeBookmarkLines(undefined)).toEqual([]);
    expect(areBookmarkArraysEqual([1, 3], [1, 3])).toBe(true);
    expect(areBookmarkArraysEqual([1, 3], [1, 4])).toBe(false);
    expect(areBookmarkArraysEqual(undefined, [])).toBe(true);
  });

  it("toggles, sets (clamped/deduped/sorted), and clears bookmarks", () => {
    const view = mountView("alpha\nbeta\ngamma\ndelta");

    toggleBookmarkAtCursor(view, 2);
    expect(getBookmarkLineNumbers(view.state)).toEqual([2]);

    toggleBookmarkAtCursor(view, 2);
    expect(getBookmarkLineNumbers(view.state)).toEqual([]);

    view.dispatch({
      effects: setBookmarksEffect.of([4, 2, 99, 0, 2]),
    });
    expect(getBookmarkLineNumbers(view.state)).toEqual([2, 4]);

    clearAllBookmarks(view);
    expect(getBookmarkLineNumbers(view.state)).toEqual([]);
  });

  it("preserves full trimmed line text without hard 22-char truncation", () => {
    const longLine =
      "This is a deliberately long line that exceeds twenty-two characters";
    const view = mountView(`   ${longLine}   \n   \nshort`);

    view.dispatch({ effects: setBookmarksEffect.of([1, 2]) });
    expect(getBookmarkedLines(view)).toEqual([
      { line: 1, text: longLine, pos: 0 },
      { line: 2, text: "(empty line)", pos: view.state.doc.line(2).from },
    ]);

    expect(
      getBookmarksFromContent(`   ${longLine}   \r\n   \r\nshort`, [2, 1, 99]),
    ).toEqual([
      { line: 1, text: longLine, pos: 0 },
      { line: 2, text: "(empty line)", pos: longLine.length + 7 },
    ]);
  });

  it("jumps next and previous by line number even when cursor is mid-line", () => {
    const view = mountView("line one\nline two bookmarked\nline three\nline four");
    view.dispatch({ effects: setBookmarksEffect.of([1, 2, 4]) });

    // Place cursor in middle of bookmarked line 2
    const line2 = view.state.doc.line(2);
    view.dispatch({ selection: { anchor: line2.from + 10 } });

    // Previous should move to line 1, NOT line 2 col 1
    expect(jumpToPrevBookmark(view)).toBe(true);
    expect(view.state.doc.lineAt(view.state.selection.main.head).number).toBe(1);

    // Wrap previous from line 1 -> line 4
    expect(jumpToPrevBookmark(view)).toBe(true);
    expect(view.state.doc.lineAt(view.state.selection.main.head).number).toBe(4);

    // Wrap next from line 4 -> line 1
    expect(jumpToNextBookmark(view)).toBe(true);
    expect(view.state.doc.lineAt(view.state.selection.main.head).number).toBe(1);

    // Cursor mid-line on line 2 -> Next goes to line 4
    view.dispatch({ selection: { anchor: line2.from + 5 } });
    expect(jumpToNextBookmark(view)).toBe(true);
    expect(view.state.doc.lineAt(view.state.selection.main.head).number).toBe(4);

    clearAllBookmarks(view);
    expect(jumpToNextBookmark(view)).toBe(false);
    expect(jumpToPrevBookmark(view)).toBe(false);
  });

  it("handles edits: typing keeps bookmark, Enter pushes down, deleting full line removes it, merging snaps and dedupes", () => {
    const view = mountView("first\nsecond\nthird\nfourth");
    view.dispatch({ effects: setBookmarksEffect.of([2, 4]) });

    // Typing inside bookmarked line 2 keeps line 2 bookmarked
    const l2 = view.state.doc.line(2);
    view.dispatch({ changes: { from: l2.to, insert: "!" } });
    expect(getBookmarkLineNumbers(view.state)).toEqual([2, 4]);

    // Pressing Enter at start of line 2 pushes bookmarks down to lines 3 and 5
    view.dispatch({ changes: { from: view.state.doc.line(2).from, insert: "\n" } });
    expect(getBookmarkLineNumbers(view.state)).toEqual([3, 5]);

    // Deleting full bookmarked line 3 removes that bookmark and shifts line 5 -> 4
    const l3 = view.state.doc.line(3);
    view.dispatch({ changes: { from: l3.from, to: l3.to + 1 } });
    expect(getBookmarkLineNumbers(view.state)).toEqual([4]);

    // Deleting full last bookmarked line removes it cleanly
    const l4 = view.state.doc.line(4);
    view.dispatch({ changes: { from: l4.from - 1, to: l4.to } });
    expect(getBookmarkLineNumbers(view.state)).toEqual([]);

    // Merging two bookmarked lines deduplicates and keeps marker at line.from so toggle removes it
    view.dispatch({ effects: setBookmarksEffect.of([1, 2]) });
    const l1 = view.state.doc.line(1);
    view.dispatch({ changes: { from: l1.to, to: l1.to + 1 } });
    expect(getBookmarkLineNumbers(view.state)).toEqual([1]);

    view.dispatch({ effects: toggleBookmarkEffect.of(1) });
    expect(getBookmarkLineNumbers(view.state)).toEqual([]);
  });
});
