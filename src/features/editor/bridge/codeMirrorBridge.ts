import type { EditorView } from "@codemirror/view";
import * as cmd from "../../../core/utils/editorCommands";
import * as bookmarkOps from "../services/bookmarkExtension";
import type { EditorPaneId, IEditorBridge } from "./types";

export function createCodeMirrorBridge(
  paneId: EditorPaneId,
  view: EditorView,
  onFlush?: () => void,
): IEditorBridge {
  return {
    paneId,

    focus() {
      view.focus();
    },

    flush() {
      onFlush?.();
    },

    getContent() {
      return view.state.doc.toString();
    },

    getSelection() {
      const { from, to } = view.state.selection.main;
      return view.state.doc.sliceString(from, to);
    },

    insertText(text: string) {
      cmd.insertTextAtCursor(view, text);
      view.focus();
    },

    replaceSelection(text: string) {
      const { from, to } = view.state.selection.main;
      if (from === to) return false;
      view.dispatch({
        changes: { from, to, insert: text },
        selection: { anchor: from, head: from + text.length },
        scrollIntoView: true,
      });
      view.focus();
      return true;
    },

    replaceContent(text: string) {
      view.dispatch({
        changes: { from: 0, to: view.state.doc.length, insert: text },
      });
      view.focus();
    },

    goToLine(lineNum: number, col = 1) {
      const doc = view.state.doc;
      const targetLineNum = Math.max(1, Math.min(lineNum, doc.lines));
      const line = doc.line(targetLineNum);
      const colOffset = Math.min(Math.max(1, col) - 1, line.length);
      view.dispatch({
        selection: { anchor: line.from + colOffset },
        scrollIntoView: true,
      });
      view.focus();
    },

    goToOffset(offset: number) {
      const targetOffset = Math.max(0, Math.min(offset, view.state.doc.length));
      view.dispatch({
        selection: { anchor: targetOffset },
        scrollIntoView: true,
      });
      view.focus();
    },

    getCursorSnapshot() {
      const head = view.state.selection.main.head;
      const lineObj = view.state.doc.lineAt(head);
      return {
        line: lineObj.number,
        col: head - lineObj.from + 1,
        maxLines: view.state.doc.lines,
        offset: head,
        maxOffset: view.state.doc.length,
      };
    },

    runCommand(fn) {
      fn(view);
      view.focus();
    },

    toggleBookmark(line) {
      bookmarkOps.toggleBookmarkAtCursor(view, line);
      view.focus();
    },

    nextBookmark() {
      return bookmarkOps.jumpToNextBookmark(view);
    },

    prevBookmark() {
      return bookmarkOps.jumpToPrevBookmark(view);
    },

    clearBookmarks() {
      bookmarkOps.clearAllBookmarks(view);
      view.focus();
    },

    jumpToBookmark(line) {
      bookmarkOps.jumpToLine(view, line);
    },

    getBookmarks() {
      return bookmarkOps.getBookmarkedLines(view);
    },

    getTopVisibleLine() {
      const scrollDOM = view.scrollDOM;
      const scrollTop = Math.max(0, scrollDOM.scrollTop);
      const doc = view.state.doc;
      if (doc.lines <= 1) return 1;
      const block = view.lineBlockAtHeight(scrollTop);
      const line = doc.lineAt(block.from);
      const height = block.height > 0 ? block.height : 1;
      const fraction = Math.max(0, Math.min(1, (scrollTop - block.top) / height));
      return line.number + fraction;
    },

    scrollToLine(lineNum) {
      const doc = view.state.doc;
      const maxLine = doc.lines;
      const clamped = Math.max(1, Math.min(lineNum, maxLine));
      const wholeLine = Math.floor(clamped);
      const fraction = clamped - wholeLine;

      const computeTargetTop = (): number => {
        const currentDoc = view.state.doc;
        const safeLine = Math.max(1, Math.min(wholeLine, currentDoc.lines));
        const line = currentDoc.line(safeLine);
        const block = view.lineBlockAt(line.from);
        return Math.max(
          0,
          block.top + fraction * (block.height > 0 ? block.height : 0),
        );
      };

      const initialTop = computeTargetTop();
      view.scrollDOM.scrollTop = initialTop;

      // CodeMirror estimates heights for off-screen wrapped lines until they enter
      // the viewport. Re-read once after layout measurement so long wrapped paragraphs
      // (e.g. LaTeX/Markdown) align accurately without drifting.
      if (typeof view.requestMeasure === "function") {
        view.requestMeasure({
          key: "scripta-scroll-sync",
          read: computeTargetTop,
          write: (measuredTop) => {
            if (Math.abs(view.scrollDOM.scrollTop - measuredTop) > 1) {
              view.scrollDOM.scrollTop = measuredTop;
            }
          },
        });
      }
    },

    onScroll(listener) {
      const scrollDOM = view.scrollDOM;
      let rafId: number | null = null;
      const handleScroll = () => {
        if (rafId !== null) return;
        rafId = requestAnimationFrame(() => {
          rafId = null;
          const scrollTop = Math.max(0, scrollDOM.scrollTop);
          const doc = view.state.doc;
          if (doc.lines <= 1) {
            listener(1);
            return;
          }
          const block = view.lineBlockAtHeight(scrollTop);
          const line = doc.lineAt(block.from);
          const height = block.height > 0 ? block.height : 1;
          const fraction = Math.max(
            0,
            Math.min(1, (scrollTop - block.top) / height),
          );
          listener(line.number + fraction);
        });
      };
      scrollDOM.addEventListener("scroll", handleScroll, { passive: true });
      return () => {
        scrollDOM.removeEventListener("scroll", handleScroll);
        if (rafId !== null) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
      };
    },

    replaceLine(lineNum, nextText) {
      const doc = view.state.doc;
      if (!Number.isInteger(lineNum) || lineNum < 1 || lineNum > doc.lines) {
        return false;
      }
      const line = doc.line(lineNum);
      if (line.text === nextText) return false;
      view.dispatch({
        changes: { from: line.from, to: line.to, insert: nextText },
      });
      return true;
    },

    getRawView() {
      return view;
    },
  };
}
