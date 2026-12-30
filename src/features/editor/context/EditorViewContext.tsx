import React, { useCallback, useMemo, useRef } from "react";
import type { ReactNode } from "react";
import type { EditorView } from "@codemirror/view";
import { createCodeMirrorBridge } from "../bridge/codeMirrorBridge";
import {
  DEFAULT_EDITOR_PANE_ID,
  type EditorPaneId,
  type IEditorBridge,
} from "../bridge/types";
import { EditorViewContext } from "./EditorViewContextInstance";

interface RegisteredPane {
  view: EditorView;
  bridge: IEditorBridge;
}

export const EditorViewProvider: React.FC<{ children: ReactNode }> = ({
  children,
}) => {
  const viewRef = useRef<EditorView | null>(null);
  const panesRef = useRef<Map<EditorPaneId, RegisteredPane>>(new Map());
  const activePaneIdRef = useRef<EditorPaneId>(DEFAULT_EDITOR_PANE_ID);
  const paneListenersRef = useRef<Set<() => void>>(new Set());

  const notifyPaneListeners = useCallback(() => {
    paneListenersRef.current.forEach((listener) => listener());
  }, []);

  const subscribePaneChange = useCallback((listener: () => void) => {
    paneListenersRef.current.add(listener);
    return () => {
      paneListenersRef.current.delete(listener);
    };
  }, []);

  const syncActiveViewRef = useCallback(() => {
    const active = panesRef.current.get(activePaneIdRef.current);
    if (active) {
      viewRef.current = active.view;
      return;
    }
    const first = panesRef.current.entries().next();
    if (!first.done) {
      activePaneIdRef.current = first.value[0];
      viewRef.current = first.value[1].view;
      return;
    }
    viewRef.current = null;
  }, []);

  const registerPane = useCallback(
    (paneId: EditorPaneId, view: EditorView, bridge: IEditorBridge) => {
      panesRef.current.set(paneId, { view, bridge });
      if (panesRef.current.size === 1 || activePaneIdRef.current === paneId) {
        activePaneIdRef.current = paneId;
        viewRef.current = view;
      }
      notifyPaneListeners();
    },
    [notifyPaneListeners],
  );

  const unregisterPane = useCallback(
    (paneId: EditorPaneId) => {
      panesRef.current.delete(paneId);
      syncActiveViewRef();
      notifyPaneListeners();
    },
    [syncActiveViewRef, notifyPaneListeners],
  );

  const setActivePane = useCallback(
    (paneId: EditorPaneId) => {
      const pane = panesRef.current.get(paneId);
      if (!pane) return;
      activePaneIdRef.current = paneId;
      viewRef.current = pane.view;
      notifyPaneListeners();
    },
    [notifyPaneListeners],
  );

  const getActivePaneId = useCallback(() => activePaneIdRef.current, []);

  const getPaneBridge = useCallback((paneId?: EditorPaneId) => {
    const targetId = paneId ?? activePaneIdRef.current;
    return panesRef.current.get(targetId)?.bridge ?? null;
  }, []);

  const getActiveBridge = useCallback(
    () => panesRef.current.get(activePaneIdRef.current)?.bridge ?? null,
    [],
  );

  const getPaneIds = useCallback(
    () => Array.from(panesRef.current.keys()),
    [],
  );

  const setView = useCallback(
    (view: EditorView | null) => {
      if (view) {
        registerPane(
          DEFAULT_EDITOR_PANE_ID,
          view,
          createCodeMirrorBridge(DEFAULT_EDITOR_PANE_ID, view),
        );
      } else {
        unregisterPane(DEFAULT_EDITOR_PANE_ID);
      }
    },
    [registerPane, unregisterPane],
  );

  const value = useMemo(
    () => ({
      viewRef,
      setView,
      registerPane,
      unregisterPane,
      setActivePane,
      getActivePaneId,
      getPaneBridge,
      getActiveBridge,
      getPaneIds,
      subscribePaneChange,
    }),
    [
      setView,
      registerPane,
      unregisterPane,
      setActivePane,
      getActivePaneId,
      getPaneBridge,
      getActiveBridge,
      getPaneIds,
      subscribePaneChange,
    ],
  );

  return (
    <EditorViewContext.Provider value={value}>
      {children}
    </EditorViewContext.Provider>
  );
};
