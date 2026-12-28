import type { EditorView } from "@codemirror/view";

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
  getRawView(): EditorView | null;
}
