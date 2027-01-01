import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("../../../../core/utils/idbStorage", () => ({
  saveSessionTabs: vi.fn().mockResolvedValue(undefined),
  loadSessionTabs: vi.fn().mockResolvedValue(null),
  saveSettings: vi.fn().mockResolvedValue(undefined),
  loadSettings: vi.fn().mockResolvedValue(null),
}));

vi.mock("../CodeEditor", () => ({
  CodeEditor: ({ paneId, tabId }: { paneId: string; tabId: string }) => (
    <div data-testid={`mock-editor-${paneId}`} data-tab-id={tabId}>
      {paneId}:{tabId}
    </div>
  ),
}));

import { SplitEditorWorkspace } from "../SplitEditorWorkspace";
import { useEditorStore } from "../../../tabs/store";
import { useSplitEditorStore } from "../../store/splitEditorStore";
import { EditorViewContext } from "../../context/EditorViewContextInstance";
import type { FileTab } from "../../../../core/types/file.types";
import type { EditorViewContextType } from "../../context/EditorViewContextInstance";

function makeTab(id: string, name: string): FileTab {
  return {
    id,
    name,
    content: `content of ${name}`,
    savedContent: `content of ${name}`,
    language: "markdown",
    isModified: false,
    encoding: "UTF-8",
    lineEnding: "LF",
  };
}

function renderWithEditorContext(
  activeTab: FileTab,
  setActivePane = vi.fn(),
) {
  const ctx: EditorViewContextType = {
    viewRef: { current: null },
    setView: vi.fn(),
    registerPane: vi.fn(),
    unregisterPane: vi.fn(),
    setActivePane,
    getActivePaneId: () => "primary",
    getPaneBridge: () => null,
    getActiveBridge: () => null,
    getPaneIds: () => ["primary", "secondary"],
    subscribePaneChange: () => () => {},
  };

  return {
    setActivePane,
    ...render(
      <EditorViewContext.Provider value={ctx}>
        <SplitEditorWorkspace activeTab={activeTab} />
      </EditorViewContext.Provider>,
    ),
  };
}

describe("SplitEditorWorkspace", () => {
  const tabA = makeTab("tab-a", "alpha.md");
  const tabB = makeTab("tab-b", "beta.md");
  const tabC = makeTab("tab-c", "gamma.md");

  beforeEach(() => {
    Object.defineProperty(window, "innerWidth", {
      value: 1440,
      writable: true,
      configurable: true,
    });
    useEditorStore.setState({
      tabs: [tabA, tabB, tabC],
      activeTabId: "tab-a",
      recentTabIds: ["tab-a"],
      tabGroups: [],
    });
    useSplitEditorStore.setState({
      isSplitEditorOpen: false,
      secondaryTabId: null,
      activePaneId: "primary",
      splitRatio: 0.5,
    });
  });

  it("renders only the primary pane when split editor is closed", () => {
    renderWithEditorContext(tabA);
    expect(screen.getByTestId("mock-editor-primary")).toHaveAttribute(
      "data-tab-id",
      "tab-a",
    );
    expect(screen.queryByTestId("mock-editor-secondary")).toBeNull();
  });

  it("renders two panes, allows switching secondary file, focusing, swapping, and closing", async () => {
    const user = userEvent.setup();
    useSplitEditorStore.setState({
      isSplitEditorOpen: true,
      secondaryTabId: "tab-b",
      activePaneId: "primary",
      splitRatio: 0.5,
    });

    const { setActivePane } = renderWithEditorContext(tabA);

    expect(screen.getByTestId("mock-editor-primary")).toHaveAttribute(
      "data-tab-id",
      "tab-a",
    );
    expect(screen.getByTestId("mock-editor-secondary")).toHaveAttribute(
      "data-tab-id",
      "tab-b",
    );

    // Switch secondary pane file via select
    const rightSelect = screen.getByLabelText(
      "Select file for right editor pane",
    );
    await user.selectOptions(rightSelect, "tab-c");
    expect(useSplitEditorStore.getState().secondaryTabId).toBe("tab-c");

    // Focus secondary pane
    fireEvent.mouseDown(screen.getByTestId("mock-editor-secondary"));
    expect(setActivePane).toHaveBeenCalledWith("secondary");
    expect(useSplitEditorStore.getState().activePaneId).toBe("secondary");

    // Swap panes
    await user.click(screen.getByTitle("Swap left and right panes"));
    expect(useEditorStore.getState().activeTabId).toBe("tab-c");
    expect(useSplitEditorStore.getState().secondaryTabId).toBe("tab-a");

    // Close split editor
    await user.click(screen.getByTitle("Close split editor pane"));
    expect(useSplitEditorStore.getState().isSplitEditorOpen).toBe(false);
  });

  it("falls back cleanly when the secondary tab is closed", () => {
    useSplitEditorStore.setState({
      isSplitEditorOpen: true,
      secondaryTabId: "tab-c",
    });
    useEditorStore.setState({
      tabs: [tabA, tabB],
      activeTabId: "tab-a",
    });

    renderWithEditorContext(tabA);
    expect(useSplitEditorStore.getState().secondaryTabId).toBe("tab-b");
    expect(screen.getByTestId("mock-editor-secondary")).toHaveAttribute(
      "data-tab-id",
      "tab-b",
    );
  });

  it("collapses to single pane on narrow mobile viewports", () => {
    const originalMatchMedia = window.matchMedia;
    Object.defineProperty(window, "innerWidth", {
      value: 600,
      writable: true,
      configurable: true,
    });
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      configurable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: query === "(max-width: 767px)",
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    });
    useSplitEditorStore.setState({
      isSplitEditorOpen: true,
      secondaryTabId: "tab-b",
    });

    try {
      renderWithEditorContext(tabA);
      expect(screen.getByTestId("mock-editor-primary")).toBeInTheDocument();
      expect(screen.queryByTestId("mock-editor-secondary")).toBeNull();
    } finally {
      Object.defineProperty(window, "matchMedia", {
        writable: true,
        configurable: true,
        value: originalMatchMedia,
      });
    }
  });
});
