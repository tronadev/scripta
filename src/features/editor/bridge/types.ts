import type { EditorView } from "@codemirror/view";
import type { BookmarkItem } from "../services/bookmarkExtension";

export type EditorPaneId = string;

export const DEFAULT_EDITOR_PANE_ID: EditorPaneId = "primary";

export interface EditorCursorSnapshot {
  line: number;
  col: number;
  maxLines: number;
  offset: number;
  maxOffset: number;
}

/**
 * Abstract editor bridge decoupling commands & multi-pane orchestration from
 * direct CodeMirror `EditorView` internals. Enables Split Editor panes and
 * future editor engines without rewriting command handlers.
 */
export interface IEditorBridge {
  readonly paneId: EditorPaneId;
  focus(): void;
  flush(): void;
  getContent(): string;
  getSelection(): string;
  insertText(text: string): void;
  replaceSelection(text: string): boolean;
  replaceContent(text: string): void;
  goToLine(lineNum: number, col?: number): void;
  goToOffset(offset: number): void;
  getCursorSnapshot(): EditorCursorSnapshot;
  runCommand(fn: (view: EditorView) => boolean | void): void;
  /** Toggle bookmark at cursor line or specified 1-based line number. */
  toggleBookmark(line?: number): void;
  /** Jump to next bookmarked line after cursor's line (wraps around). */
  nextBookmark(): boolean;
  /** Jump to previous bookmarked line before cursor's line (wraps around). */
  prevBookmark(): boolean;
  /** Clear all bookmarks in current document. */
  clearBookmarks(): void;
  /** Jump directly to a bookmarked 1-based line number. */
  jumpToBookmark(line: number): void;
  /** Retrieve sorted list of bookmarked lines with full trimmed text. */
  getBookmarks(): BookmarkItem[];
  /** Returns fractional 1-based line number at the top of the editor viewport. */
  getTopVisibleLine(): number;
  /** Smoothly scrolls the editor viewport so the given 1-based line aligns near top, without stealing focus. */
  scrollToLine(lineNum: number): void;
  /** Subscribes to rAF-throttled scroll events, reporting fractional 1-based top visible line. */
  onScroll(listener: (topLine: number) => void): () => void;
  /** Replaces a single 1-based line in place (preserves undo history & cursor on other lines). */
  replaceLine(lineNum: number, nextText: string): boolean;
  getRawView(): EditorView | null;
}
