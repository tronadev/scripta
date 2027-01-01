import { describe, it, expect, vi, beforeAll, afterAll, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";

vi.mock("../../../../core/utils/idbStorage", () => ({
  saveSessionTabs: vi.fn().mockResolvedValue(undefined),
  loadSessionTabs: vi.fn().mockResolvedValue(null),
  saveSettings: vi.fn().mockResolvedValue(undefined),
  loadSettings: vi.fn().mockResolvedValue(null),
}));

import { CompactFindReplaceBar } from "../CompactFindReplaceBar";
import {
  liveSearchHighlightField,
} from "../../services/searchService";
import { useEditorStore } from "../../../tabs/store";
import { useSettingsStore } from "../../../settings/store/settingsStore";
import {
  DEFAULT_SEARCH_OPTIONS,
  useSearchSessionStore,
} from "../../store/searchSessionStore";
import { EditorViewContext } from "../../context/EditorViewContextInstance";
import type { EditorViewContextType } from "../../context/EditorViewContextInstance";
import type { FileTab } from "../../../../core/types/file.types";

function makeTab(content: string): FileTab {
  return {
    id: "t1",
    name: "notes.md",
    content,
    savedContent: content,
    language: "markdown",
    isModified: false,
    encoding: "UTF-8",
    lineEnding: "LF",
  };
}

function createEditorView(doc: string): EditorView {
  const parent = document.createElement("div");
  document.body.appendChild(parent);
  return new EditorView({
    state: EditorState.create({
      doc,
      extensions: [liveSearchHighlightField],
    }),
    parent,
  });
}

function renderBar(view: EditorView | null) {
  const ctx: EditorViewContextType = {
    viewRef: { current: view },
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
      <CompactFindReplaceBar />
    </EditorViewContext.Provider>,
  );
}

describe("CompactFindReplaceBar", () => {
  const originalGetClientRects = Range.prototype.getClientRects;
  const originalGetBoundingClientRect = Range.prototype.getBoundingClientRect;

  beforeAll(() => {
    // jsdom lacks Range layout rect APIs triggered by CodeMirror's rAF measurement
    Range.prototype.getClientRects = () =>
      ({ length: 0, item: () => null, [Symbol.iterator]: function* () {} }) as DOMRectList;
    Range.prototype.getBoundingClientRect = () =>
      ({
        x: 0,
        y: 0,
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        width: 0,
        height: 0,
        toJSON: () => ({}),
      }) as DOMRect;
  });

  afterAll(() => {
    Range.prototype.getClientRects = originalGetClientRects;
    Range.prototype.getBoundingClientRect = originalGetBoundingClientRect;
  });

  beforeEach(() => {
    useEditorStore.setState({
      isSearching: true,
      tabs: [makeTab("hello world\nHello scripta\nhello again")],
      activeTabId: "t1",
      recentTabIds: ["t1"],
      tabGroups: [],
    });
    useSettingsStore.setState((s) => ({
      settings: {
        ...s.settings,
        findReplaceMode: "compact",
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

  it("updates live match counter, toggles flags, navigates with Enter without losing focus, and clears on Close", async () => {
    const user = userEvent.setup();
    const view = createEditorView("hello world\nHello scripta\nhello again");

    try {
      renderBar(view);
      const findInput = screen.getByLabelText("Find text");
      await user.type(findInput, "hello");

      await waitFor(() => {
        expect(screen.getByText("1/3")).toBeInTheDocument();
      });

      // Match case narrows 3 -> 2
      await user.click(screen.getByLabelText("Match case"));
      await waitFor(() => {
        expect(screen.getByText("1/2")).toBeInTheDocument();
      });

      // Pressing Enter from findInput moves to next match while keeping focus
      findInput.focus();
      await user.keyboard("{Enter}");
      expect(findInput).toHaveFocus();
      expect(screen.getByText(/^[12]\/2$/)).toBeInTheDocument();

      // Switch to full dialog updates global setting
      await user.click(screen.getByLabelText("Switch to Full Dialog"));
      expect(useSettingsStore.getState().settings.findReplaceMode).toBe(
        "dialog",
      );

      // Escape closes search and clears live highlights
      await user.keyboard("{Escape}");
      expect(useEditorStore.getState().isSearching).toBe(false);
      expect(view.state.field(liveSearchHighlightField).size).toBe(0);
    } finally {
      view.destroy();
      view.dom.parentElement?.remove();
    }
  });

  it("shows invalid regex state and toggles collapsible Replace row", async () => {
    const user = userEvent.setup();
    const view = createEditorView("foo bar foo");

    try {
      renderBar(view);
      const findInput = screen.getByLabelText("Find text");

      await user.click(screen.getByLabelText("Use regular expression"));
      await user.type(findInput, "[[unclosed");
      expect(screen.getByText("Regex!")).toBeInTheDocument();

      // Fix regex and replace all via collapsible Replace row
      await user.clear(findInput);
      await user.type(findInput, "foo");
      await waitFor(() => {
        expect(screen.getByText("1/2")).toBeInTheDocument();
      });

      await user.click(screen.getByLabelText("Toggle Replace"));
      const replaceInput = screen.getByLabelText("Replace text");
      await user.type(replaceInput, "baz");
      await user.click(screen.getByLabelText("Replace All"));

      expect(view.state.doc.toString()).toBe("baz bar baz");
    } finally {
      view.destroy();
      view.dom.parentElement?.remove();
    }
  });
});
