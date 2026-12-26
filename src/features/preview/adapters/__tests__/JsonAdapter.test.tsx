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
import type { FileTab } from "../../../../core/types/file.types";

function makeJsonTab(content: string): FileTab {
  return {
    id: "json-1",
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
  });

  it("renders EmptyState when content is empty", () => {
    render(<JsonHost tab={makeJsonTab("   ")} />);
    expect(screen.getByText("Empty JSON Document")).toBeInTheDocument();
  });

  it("renders danger EmptyState on invalid JSON syntax", () => {
    render(<JsonHost tab={makeJsonTab("{ broken json")} />);
    expect(screen.getByText("Invalid JSON Syntax")).toBeInTheDocument();
  });

  it("renders collapsible JSON tree and toggles Collapse All via injected header actions", async () => {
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

    await user.click(screen.getByTitle("Collapse All"));
    expect(screen.getByText("4 items")).toBeInTheDocument();
    expect(screen.queryByText('"Alice"')).toBeNull();
  });

  it("switches to DataTable view for table-compatible JSON arrays", async () => {
    const user = userEvent.setup();
    const json = JSON.stringify([
      { id: 1, name: "Alpha" },
      { id: 2, name: "Beta" },
    ]);

    render(<JsonHost tab={makeJsonTab(json)} />);

    await user.click(screen.getByTitle("Switch to Table View"));
    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(screen.getByText("Alpha")).toBeInTheDocument();
    expect(screen.getByText("Beta")).toBeInTheDocument();
  });
});
