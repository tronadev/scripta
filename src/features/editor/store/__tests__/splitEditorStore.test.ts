import { describe, it, expect, beforeEach } from "vitest";
import { DEFAULT_EDITOR_PANE_ID } from "../../bridge/types";
import {
  SECONDARY_EDITOR_PANE_ID,
  useSplitEditorStore,
} from "../splitEditorStore";

describe("useSplitEditorStore", () => {
  beforeEach(() => {
    useSplitEditorStore.setState({
      isSplitEditorOpen: false,
      secondaryTabId: null,
      activePaneId: DEFAULT_EDITOR_PANE_ID,
      splitRatio: 0.5,
    });
  });

  it("opens, toggles, and closes the split editor pane", () => {
    useSplitEditorStore.getState().openSplitEditor("tab-2");
    expect(useSplitEditorStore.getState().isSplitEditorOpen).toBe(true);
    expect(useSplitEditorStore.getState().secondaryTabId).toBe("tab-2");

    useSplitEditorStore.getState().setActivePaneId(SECONDARY_EDITOR_PANE_ID);
    expect(useSplitEditorStore.getState().activePaneId).toBe("secondary");

    useSplitEditorStore.getState().closeSplitEditor();
    expect(useSplitEditorStore.getState().isSplitEditorOpen).toBe(false);
    expect(useSplitEditorStore.getState().secondaryTabId).toBeNull();
    expect(useSplitEditorStore.getState().activePaneId).toBe(
      DEFAULT_EDITOR_PANE_ID,
    );

    useSplitEditorStore.getState().toggleSplitEditor("tab-3");
    expect(useSplitEditorStore.getState().isSplitEditorOpen).toBe(true);
    expect(useSplitEditorStore.getState().secondaryTabId).toBe("tab-3");
    useSplitEditorStore.getState().toggleSplitEditor();
    expect(useSplitEditorStore.getState().isSplitEditorOpen).toBe(false);
  });

  it("clamps splitRatio within [0.2, 0.8]", () => {
    useSplitEditorStore.getState().setSplitRatio(0.01);
    expect(useSplitEditorStore.getState().splitRatio).toBe(0.2);

    useSplitEditorStore.getState().setSplitRatio(0.99);
    expect(useSplitEditorStore.getState().splitRatio).toBe(0.8);

    useSplitEditorStore.getState().setSplitRatio(0.65);
    expect(useSplitEditorStore.getState().splitRatio).toBe(0.65);
  });
});
