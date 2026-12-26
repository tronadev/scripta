import { createContext } from "react";
import type { RefObject } from "react";
import type { EditorView } from "@codemirror/view";
import type { EditorPaneId, IEditorBridge } from "../bridge/types";

export interface EditorViewContextType {
  /** Ref pointing to the currently active pane's EditorView (backward-compatible). */
  viewRef: RefObject<EditorView | null>;
  /** Legacy helper registering/clearing the default "primary" pane. */
  setView: (view: EditorView | null) => void;

  /** Multi-pane Split Editor registry API. */
  registerPane: (
    paneId: EditorPaneId,
    view: EditorView,
    bridge: IEditorBridge,
  ) => void;
  unregisterPane: (paneId: EditorPaneId) => void;
  setActivePane: (paneId: EditorPaneId) => void;
  getActivePaneId: () => EditorPaneId;
  getPaneBridge: (paneId?: EditorPaneId) => IEditorBridge | null;
  getActiveBridge: () => IEditorBridge | null;
  getPaneIds: () => EditorPaneId[];
}

export const EditorViewContext = createContext<EditorViewContextType | null>(
  null,
);
