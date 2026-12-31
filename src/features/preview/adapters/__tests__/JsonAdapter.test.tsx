import { useState, type ReactNode } from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("../../../../core/utils/idbStorage", () => ({
  saveSessionTabs: vi.fn().mockResolvedValue(undefined),
  loadSessionTabs: vi.fn().mockResolvedValue(null),
  saveSettings: vi.fn().mockResolvedValue(undefined),
  loadSettings: vi.fn().mockResolvedValue(null),
}));

import { JsonAdapter } from "../JsonAdapter";
import { usePreviewSessionStore } from "../../store/previewSessionStore";
import { useSettingsStore } from "../../../settings/store/settingsStore";
import type { FileTab } from "../../../../core/types/file.types";

function makeJsonTab(content: string, id = "json-1"): FileTab {
  return {
    id,
    name: "data.json",
    content,
    savedContent: content,
    language: "json",
    isModified: false,
    encoding: "UTF-8",
    lineEnding: "LF",
    previewType: "json",
  };
}

function JsonHost({ tab }: { tab: FileTab }) {
  const [headerActions, setHeaderActions] = useState<ReactNode>(null);
  return (
    <div>
      <div data-testid="header-actions">{headerActions}</div>
      <JsonAdapter tab={tab} setHeaderActions={setHeaderActions} />
    </div>
  );
}

describe("JsonAdapter", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    usePreviewSessionStore.setState({ sessions: {} });
    useSettingsStore.setState((s) => ({
      settings: {
        ...s.settings,
        theme: "dark",
        jsonTheme: "default",
        jsonDefaultExpandDepth: 2,
        jsonDefaultView: "tree",
        jsonShowArrayIndices: true,
        jsonShowItemCounts: true,
        jsonIndent: 2,
        jsonSmartTypeCast: true,
      },
    }));
  });

  it("renders EmptyState when content is empty", () => {
    render(<JsonHost tab={makeJsonTab("   ")} />);
    expect(screen.getByText("Empty JSON Document")).toBeInTheDocument();
  });

  it("renders danger EmptyState on invalid JSON syntax", () => {
    render(<JsonHost tab={makeJsonTab("{ broken json")} />);
    expect(screen.getByText("Invalid JSON Syntax")).toBeInTheDocument();
  });

  it("renders literal JSON null without crashing", () => {
    render(<JsonHost tab={makeJsonTab("null")} />);
    expect(screen.getByText("null")).toBeInTheDocument();
  });

  it("renders collapsible JSON tree with icon-only header actions and toggles Collapse All", async () => {
    const user = userEvent.setup();
    const json = JSON.stringify({
      user: { name: "Alice", age: 30, active: true, note: null },
    });

    render(<JsonHost tab={makeJsonTab(json)} />);

    expect(screen.getByText('"user":')).toBeInTheDocument();
    expect(screen.getByText('"Alice"')).toBeInTheDocument();
    expect(screen.getByText("30")).toBeInTheDocument();
    expect(screen.getByText("true")).toBeInTheDocument();
    expect(screen.getByText("null")).toBeInTheDocument();

    expect(
      screen.getByRole("button", { name: "Expand All" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Collapse All" }),
    ).toBeInTheDocument();
    expect(screen.queryByText("Expand All")).toBeNull();
    expect(screen.queryByText("Collapse All")).toBeNull();
    expect(screen.queryByText("Copy JSON")).toBeNull();

    await user.click(screen.getByTitle("Collapse All"));
    expect(screen.getByText("4 items")).toBeInTheDocument();
    expect(screen.queryByText('"Alice"')).toBeNull();
  });

  it("filters tree nodes and auto-expands matching branches", async () => {
    const user = userEvent.setup();
    const json = JSON.stringify({
      alpha: { beta: { target: "pyodide" } },
      other: { hidden: "value" },
    });

    render(<JsonHost tab={makeJsonTab(json)} />);

    const searchInput = screen.getByLabelText("Search JSON tree");
    await user.type(searchInput, "pyodide");

    expect(screen.getByText("1 match")).toBeInTheDocument();
    expect(screen.getByText("pyodide")).toBeInTheDocument();
  });

  it("switches to DataTable view and persists view mode across remounts", async () => {
    const user = userEvent.setup();
    const json = JSON.stringify([
      { id: 1, name: "Alpha" },
      { id: 2, name: "Beta" },
    ]);

    const { unmount } = render(<JsonHost tab={makeJsonTab(json, "tab-persist")} />);

    await user.click(screen.getByTitle("Switch to Table View"));
    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(screen.getByText("Alpha")).toBeInTheDocument();
    expect(screen.getByText("Beta")).toBeInTheDocument();

    // Unmount and remount simulating tab switch
    unmount();
    render(<JsonHost tab={makeJsonTab(json, "tab-persist")} />);
    expect(screen.getByRole("table")).toBeInTheDocument();
  });
});
