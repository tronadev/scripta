import { create } from "zustand";
import {
  DEFAULT_EDITOR_PANE_ID,
  type EditorPaneId,
} from "../bridge/types";

export const SECONDARY_EDITOR_PANE_ID: EditorPaneId = "secondary";

export interface SplitEditorStoreState {
  isSplitEditorOpen: boolean;
  secondaryTabId: string | null;
  activePaneId: EditorPaneId;
  splitRatio: number;

  openSplitEditor: (tabId?: string | null) => void;
  closeSplitEditor: () => void;
  toggleSplitEditor: (fallbackTabId?: string | null) => void;
  setSecondaryTabId: (tabId: string | null) => void;
  setActivePaneId: (paneId: EditorPaneId) => void;
  setSplitRatio: (ratio: number) => void;
}

/**
 * Pure UI state store for the side-by-side 2-pane Split Editor.
 * Intentionally decoupled from `tabs` and `workspace` stores.
 */
export const useSplitEditorStore = create<SplitEditorStoreState>(
  (set, get) => ({
    isSplitEditorOpen: false,
    secondaryTabId: null,
    activePaneId: DEFAULT_EDITOR_PANE_ID,
    splitRatio: 0.5,

    openSplitEditor: (tabId) => {
      set((state) => ({
        isSplitEditorOpen: true,
        secondaryTabId:
          tabId !== undefined ? tabId : state.secondaryTabId,
      }));
    },

    closeSplitEditor: () => {
      set({
        isSplitEditorOpen: false,
        secondaryTabId: null,
        activePaneId: DEFAULT_EDITOR_PANE_ID,
      });
    },

    toggleSplitEditor: (fallbackTabId) => {
      const { isSplitEditorOpen, closeSplitEditor, openSplitEditor } = get();
      if (isSplitEditorOpen) {
        closeSplitEditor();
      } else {
        openSplitEditor(fallbackTabId ?? null);
      }
    },

    setSecondaryTabId: (tabId) => {
      set({ secondaryTabId: tabId });
    },

    setActivePaneId: (paneId) => {
      set({ activePaneId: paneId });
    },

    setSplitRatio: (ratio) => {
      const clamped = Math.max(0.2, Math.min(0.8, ratio));
      set({ splitRatio: clamped });
    },
  }),
);
