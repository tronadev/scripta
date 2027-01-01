import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("../../../../core/utils/idbStorage", () => ({
  saveSessionTabs: vi.fn().mockResolvedValue(undefined),
  loadSessionTabs: vi.fn().mockResolvedValue(null),
  saveSettings: vi.fn().mockResolvedValue(undefined),
  loadSettings: vi.fn().mockResolvedValue(null),
}));

import { FindReplaceModal } from "../FindReplaceModal";
import { useEditorStore } from "../../../tabs/store";
import { useSettingsStore } from "../../../settings/store/settingsStore";
import {
  DEFAULT_SEARCH_OPTIONS,
  useSearchSessionStore,
} from "../../store/searchSessionStore";
import { EditorViewContext } from "../../context/EditorViewContextInstance";
import type { FileTab } from "../../../../core/types/file.types";
import type { EditorViewContextType } from "../../context/EditorViewContextInstance";

function makeTab(id: string, name: string, content: string): FileTab {
  return {
    id,
    name,
    content,
    savedContent: content,
    language: "markdown",
    isModified: false,
    encoding: "UTF-8",
    lineEnding: "LF",
  };
}

function renderModal() {
  const ctx: EditorViewContextType = {
    viewRef: { current: null },
    setView: vi.fn(),
    registerPane: vi.fn(),
    unregisterPane: vi.fn(),
    setActivePane: vi.fn(),
    getActivePaneId: () => "primary",
    getPaneBridge: () => null,
    getActiveBridge: () => null,
    getPaneIds: () => ["primary"],
    subscribePaneChange: () => () => {},
  };

  return render(
    <EditorViewContext.Provider value={ctx}>
      <FindReplaceModal />
    </EditorViewContext.Provider>,
  );
}

describe("FindReplaceModal", () => {
  beforeEach(() => {
    useEditorStore.setState({
      isSearching: true,
      tabs: [
        makeTab("t1", "notes.md", "hello scripta\nworld"),
        makeTab("t2", "app.ts", "const hello = 'scripta';"),
        makeTab("t3", "bundle.min.js", "hello minified"),
      ],
      activeTabId: "t1",
      recentTabIds: ["t1"],
      tabGroups: [],
    });
    useSettingsStore.setState((s) => ({
      settings: {
        ...s.settings,
        findReplaceMode: "dialog",
      },
    }));
    useSearchSessionStore.setState({
      activeTab: "find",
      options: { ...DEFAULT_SEARCH_OPTIONS },
      showReplaceRow: false,
      statusMessage: "",
      matchIndex: 0,
      matchTotal: 0,
      hasInvalidRegex: false,
      markedLines: [],
      markedCount: 0,
      workspaceResults: [],
      preloadedForOpen: false,
    });
  });

  it("removes redundant Close buttons from tabs and keeps titlebar Close + Escape", async () => {
    const user = userEvent.setup();
    renderModal();

    // Only the titlebar × button exists (aria-label="Close"), no text "Close" buttons
    expect(screen.getAllByRole("button", { name: /^Close$/i })).toHaveLength(1);
    expect(screen.queryByText("Close")).toBeNull();

    // Switch through all tabs and ensure none render a redundant text "Close" button
    for (const tabName of ["Replace", "Find in Workspace", "Mark", "Find"]) {
      await user.click(screen.getByRole("button", { name: tabName }));
      expect(screen.queryByText("Close")).toBeNull();
    }

    // Pressing Escape closes the modal
    await user.keyboard("{Escape}");
    expect(useEditorStore.getState().isSearching).toBe(false);
  });

  it("provides both Find Next and Find Previous on Find and Replace tabs", async () => {
    const user = userEvent.setup();
    renderModal();

    expect(
      screen.getByRole("button", { name: "Find Next" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Find Previous" }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Replace" }));

    expect(
      screen.getByRole("button", { name: "Find Next" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Find Previous" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Replace All" })).toBeInTheDocument();
    expect(screen.getByRole("separator", { hidden: true })).toBeInTheDocument();
  });

  it("disables both Clear All Marks and Copy Marked Text when no marks exist", async () => {
    const user = userEvent.setup();
    renderModal();

    await user.click(screen.getByRole("button", { name: "Mark" }));

    expect(
      screen.getByRole("button", { name: "Clear All Marks" }),
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Copy Marked Text" }),
    ).toBeDisabled();
    expect(
      screen.getByPlaceholderText("Text or pattern to mark..."),
    ).toBeInTheDocument();
  });

  it("filters open workspace tabs with include/exclude patterns and supports Clear Results and Replace in Tabs", async () => {
    const user = userEvent.setup();
    renderModal();

    await user.click(screen.getByRole("button", { name: "Find in Workspace" }));

    const findInput = screen.getByPlaceholderText(
      "Search open workspace tabs...",
    );
    const includeInput = screen.getByPlaceholderText("*.md, *.ts");
    const excludeInput = screen.getByPlaceholderText("*.min.js, *.log");

    await user.type(findInput, "hello");
    await user.type(includeInput, "*.md, *.js");
    await user.type(excludeInput, "*.min.js");
    await user.click(screen.getByRole("button", { name: "Find All" }));

    expect(screen.getByText(/Results: 1 match across 1 tab/i)).toBeInTheDocument();
    expect(screen.getByText("notes.md")).toBeInTheDocument();
    expect(screen.queryByText("app.ts")).toBeNull();
    expect(screen.queryByText("bundle.min.js")).toBeNull();

    // Clear results resets and disables button
    const clearBtn = screen.getByRole("button", { name: "Clear Results" });
    expect(clearBtn).toBeEnabled();
    await user.click(clearBtn);
    expect(clearBtn).toBeDisabled();
    expect(screen.queryByText(/Results:/i)).toBeNull();

    // Replace in Tabs switches to Replace tab preserving query
    await user.click(screen.getByRole("button", { name: "Replace in Tabs" }));
    expect(screen.getByPlaceholderText("Text to replace...")).toHaveValue(
      "hello",
    );
  });

  it("switches to compact mode via header toggle while preserving query", async () => {
    const user = userEvent.setup();
    renderModal();

    const findInput = screen.getByPlaceholderText("Enter text to find...");
    await user.type(findInput, "scripta");

    await user.click(
      screen.getByRole("button", { name: "Switch to Compact Bar" }),
    );
    expect(useSettingsStore.getState().settings.findReplaceMode).toBe(
      "compact",
    );
    expect(useSearchSessionStore.getState().options.findText).toBe("scripta");
  });
});
