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
  /** Subscribes to pane registration/unregistration/active changes without triggering context re-renders. */
  subscribePaneChange: (listener: () => void) => () => void;
}

export const EditorViewContext = createContext<EditorViewContextType | null>(
  null,
);
