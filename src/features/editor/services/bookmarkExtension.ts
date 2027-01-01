import { EditorView, gutter, GutterMarker } from "@codemirror/view";
import { StateField, StateEffect, RangeSet } from "@codemirror/state";
import type { ChangeDesc, Text } from "@codemirror/state";
import {
  areBookmarkArraysEqual,
  formatBookmarkLineText,
  getBookmarksFromContent,
  normalizeBookmarkLines,
  type BookmarkController,
  type BookmarkItem,
} from "../../../core/utils/bookmarkUtils";

export {
  areBookmarkArraysEqual,
  getBookmarksFromContent,
  normalizeBookmarkLines,
  type BookmarkController,
  type BookmarkItem,
};

// ---------------------------------------------------------------------------
// 1. Effects & Marker Definitions
// ---------------------------------------------------------------------------

export const toggleBookmarkEffect = StateEffect.define<number>(); // line number (1-based)
export const clearBookmarksEffect = StateEffect.define<void>();
export const setBookmarksEffect = StateEffect.define<number[]>(); // line numbers array

class BookmarkGutterMarker extends GutterMarker {
  override toDOM() {
    const span = document.createElement("span");
    span.className = "cm-bookmark-gutter-icon";
    span.title = "Bookmarked line (Click to remove)";
    span.setAttribute("aria-label", "Bookmarked line");
    span.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="12" height="12" fill="currentColor" aria-hidden="true"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>`;
    return span;
  }
}

const bookmarkMarker = new BookmarkGutterMarker();

// ---------------------------------------------------------------------------
// 2. RangeSet Helpers
// ---------------------------------------------------------------------------

/**
 * Build a sorted, deduplicated RangeSet anchored strictly at `line.from`.
 */
export function buildBookmarkRangeSet(
  doc: Text,
  lineNumbers: Iterable<number>,
): RangeSet<GutterMarker> {
  const seenPositions = new Set<number>();
  const positions: number[] = [];

  for (const lineNum of lineNumbers) {
    if (!Number.isInteger(lineNum) || lineNum < 1 || lineNum > doc.lines) {
      continue;
    }
    const lineFrom = doc.line(lineNum).from;
    if (!seenPositions.has(lineFrom)) {
      seenPositions.add(lineFrom);
      positions.push(lineFrom);
    }
  }

  if (positions.length === 0) return RangeSet.empty;
  positions.sort((a, b) => a - b);
  return RangeSet.of(positions.map((pos) => bookmarkMarker.range(pos)));
}

/**
 * Detect whether a full line (including its newline delimiter) was purely deleted.
 */
function isLineDeletedByChanges(
  changes: ChangeDesc,
  startDoc: Text,
  pos: number,
): boolean {
  if (pos < 0 || pos > startDoc.length) return true;
  const oldLine = startDoc.lineAt(pos);
  const isLastLine = oldLine.to === startDoc.length;
  const isFirstLine = oldLine.from === 0;
  let deleted = false;

  changes.iterChangedRanges((fromA, toA, fromB, toB) => {
    if (deleted || fromB !== toB) return;
    if (!isLastLine) {
      if (fromA <= oldLine.from && toA >= oldLine.to + 1) {
        deleted = true;
      }
    } else if (!isFirstLine && fromA <= oldLine.from - 1 && toA >= oldLine.to) {
      deleted = true;
    }
  });

  return deleted;
}

// ---------------------------------------------------------------------------
// 3. StateField for Bookmarks (Invariant: markers always sit at `line.from`)
// ---------------------------------------------------------------------------

export const bookmarkStateField = StateField.define<RangeSet<GutterMarker>>({
  create() {
    return RangeSet.empty;
  },
  update(bookmarks, tr) {
    if (tr.docChanged && bookmarks.size > 0) {
      const nextPositions: number[] = [];
      const seen = new Set<number>();
      const iter = bookmarks.iter();
      while (iter.value) {
        if (!isLineDeletedByChanges(tr.changes, tr.startState.doc, iter.from)) {
          const mappedPos = tr.changes.mapPos(iter.from, 1);
          const clampedPos = Math.max(0, Math.min(mappedPos, tr.state.doc.length));
          const snappedPos = tr.state.doc.lineAt(clampedPos).from;
          if (!seen.has(snappedPos)) {
            seen.add(snappedPos);
            nextPositions.push(snappedPos);
          }
        }
        iter.next();
      }
      nextPositions.sort((a, b) => a - b);
      bookmarks =
        nextPositions.length === 0
          ? RangeSet.empty
          : RangeSet.of(nextPositions.map((pos) => bookmarkMarker.range(pos)));
    }

    for (const e of tr.effects) {
      if (e.is(clearBookmarksEffect)) {
        bookmarks = RangeSet.empty;
      } else if (e.is(setBookmarksEffect)) {
        bookmarks = buildBookmarkRangeSet(tr.state.doc, e.value);
      } else if (e.is(toggleBookmarkEffect)) {
        const lineNum = e.value;
        if (lineNum >= 1 && lineNum <= tr.state.doc.lines) {
          const lineFrom = tr.state.doc.line(lineNum).from;
          const iter = bookmarks.iter(lineFrom);
          const exists = Boolean(iter.value && iter.from === lineFrom);

          if (exists) {
            bookmarks = bookmarks.update({
              filter: (from) => from !== lineFrom,
            });
          } else {
            bookmarks = bookmarks.update({
              add: [bookmarkMarker.range(lineFrom)],
            });
          }
        }
      }
    }

    return bookmarks;
  },
});

// ---------------------------------------------------------------------------
// 4. Bookmark Gutter Definition & Interaction
// ---------------------------------------------------------------------------

export const bookmarkGutter = gutter({
  class: "cm-bookmark-gutter",
  markers: (view) => view.state.field(bookmarkStateField),
  initialSpacer: () => bookmarkMarker,
  domEventHandlers: {
    mousedown(view, line) {
      const lineNum = view.state.doc.lineAt(line.from).number;
      view.dispatch({
        effects: toggleBookmarkEffect.of(lineNum),
      });
      return true;
    },
  },
});

// ---------------------------------------------------------------------------
// 5. Public View Helpers
// ---------------------------------------------------------------------------

function collectBookmarkLineNumbers(view: EditorView): number[] {
  return getBookmarkLineNumbers(view.state);
}

/**
 * Toggle bookmark at cursor line or specified line number.
 */
export function toggleBookmarkAtCursor(
  view: EditorView,
  targetLine?: number,
): void {
  const lineNum =
    targetLine ?? view.state.doc.lineAt(view.state.selection.main.head).number;
  view.dispatch({
    effects: toggleBookmarkEffect.of(lineNum),
  });
}

/**
 * Jump to next bookmarked line strictly after the cursor's current line (wraps around).
 */
export function jumpToNextBookmark(view: EditorView): boolean {
  const lines = collectBookmarkLineNumbers(view);
  if (lines.length === 0) return false;

  const doc = view.state.doc;
  const currentLine = doc.lineAt(view.state.selection.main.head).number;
  const nextLine = lines.find((lineNum) => lineNum > currentLine) ?? lines[0];

  jumpToLine(view, nextLine);
  return true;
}

/**
 * Jump to previous bookmarked line strictly before the cursor's current line (wraps around).
 */
export function jumpToPrevBookmark(view: EditorView): boolean {
  const lines = collectBookmarkLineNumbers(view);
  if (lines.length === 0) return false;

  const doc = view.state.doc;
  const currentLine = doc.lineAt(view.state.selection.main.head).number;
  let prevLine: number | undefined;
  for (let i = lines.length - 1; i >= 0; i--) {
    if (lines[i] < currentLine) {
      prevLine = lines[i];
      break;
    }
  }
  const targetLine = prevLine ?? lines[lines.length - 1];

  jumpToLine(view, targetLine);
  return true;
}

/**
 * Jump directly to a specific 1-based line number.
 */
export function jumpToLine(view: EditorView, lineNum: number): void {
  if (lineNum < 1 || lineNum > view.state.doc.lines) return;
  const line = view.state.doc.line(lineNum);
  view.dispatch({
    selection: { anchor: line.from },
    scrollIntoView: true,
  });
  view.focus();
}

/**
 * Clear all bookmarks in current document.
 */
export function clearAllBookmarks(view: EditorView): void {
  view.dispatch({
    effects: clearBookmarksEffect.of(),
  });
}

/**
 * Retrieve list of all bookmarked lines with full trimmed text for adaptive UI truncation.
 */
export function getBookmarkedLines(view: EditorView): BookmarkItem[] {
  const bookmarks = view.state.field(bookmarkStateField, false);
  if (!bookmarks) return [];

  const doc = view.state.doc;
  const results: BookmarkItem[] = [];

  const iter = bookmarks.iter();
  while (iter.value) {
    const line = doc.lineAt(iter.from);
    results.push({
      line: line.number,
      text: formatBookmarkLineText(line.text),
      pos: line.from,
    });
    iter.next();
  }

  return results;
}

/**
 * Get sorted line numbers (1-based) of all active bookmarks.
 */
export function getBookmarkLineNumbers(state: {
  field: <T>(field: StateField<T>, require?: boolean) => T;
  doc: { lineAt: (pos: number) => { number: number } };
}): number[] {
  const bookmarks = state.field(bookmarkStateField, false);
  if (!bookmarks) return [];

  const lines: number[] = [];
  const iter = bookmarks.iter();
  while (iter.value) {
    lines.push(state.doc.lineAt(iter.from).number);
    iter.next();
  }
  return lines;
}
