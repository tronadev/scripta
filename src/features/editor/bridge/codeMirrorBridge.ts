import type { EditorView } from "@codemirror/view";
import * as cmd from "../../../core/utils/editorCommands";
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

    getRawView() {
      return view;
    },
  };
}
