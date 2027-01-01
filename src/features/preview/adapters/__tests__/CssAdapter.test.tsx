import React, { useState } from "react";
import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";

vi.mock("../../../../core/utils/idbStorage", () => ({
  saveSettings: vi.fn().mockResolvedValue(undefined),
  loadSettings: vi.fn().mockResolvedValue(null),
  saveSessionTabs: vi.fn().mockResolvedValue(undefined),
  loadSessionTabs: vi.fn().mockResolvedValue(null),
}));

import { CssAdapter } from "../CssAdapter";
import { useEditorStore } from "../../../tabs/store";
import { usePreviewSessionStore } from "../../store/previewSessionStore";
import type { FileTab } from "../../../../core/types/file.types";

function makeTab(overrides: Partial<FileTab> = {}): FileTab {
  return {
    id: "css-1",
    name: "sample.css",
    content: ".card { color: #10b981; }",
    savedContent: ".card { color: #10b981; }",
    language: "css",
    isModified: false,
    encoding: "UTF-8",
    lineEnding: "LF",
    previewType: "css",
    ...overrides,
  };
}

describe("CssAdapter", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    usePreviewSessionStore.setState({ sessions: {} });
    useEditorStore.setState({
      tabs: [],
      tabGroups: [],
      activeTabId: null,
      recentTabIds: [],
    });
  });

  it("renders standalone Card & Media template by default and registers print handler", () => {
    const setPrintHandler = vi.fn();
    const tab = makeTab();
    useEditorStore.setState({ tabs: [tab], activeTabId: tab.id });

    render(<CssAdapter tab={tab} setPrintHandler={setPrintHandler} />);

    expect(screen.getByText("Target HTML Template")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Detach to Group/i })).toBeInTheDocument();

    const iframe = screen.getByTitle("CSS Preview Sandbox") as HTMLIFrameElement;
    expect(iframe.getAttribute("srcdoc")).toContain('class="card"');
    expect(iframe.getAttribute("srcdoc")).toContain(".card { color: #10b981; }");
    expect(iframe.getAttribute("sandbox")).toContain("allow-modals");
    expect(setPrintHandler).toHaveBeenCalledWith(expect.any(Function));
  });

  it("switches to linked mode when an HTML tab shares the same TabGroup", () => {
    const htmlTab = makeTab({
      id: "html-1",
      name: "target.html",
      content:
        '<!DOCTYPE html><html><head><link rel="stylesheet" href="sample.css"></head><body><div class="hero">Hello</div></body></html>',
      language: "html",
      previewType: "html",
      groupId: "g1",
    });
    const cssTab = makeTab({ groupId: "g1" });

    useEditorStore.setState({
      tabs: [htmlTab, cssTab],
      tabGroups: [{ id: "g1", name: "Web", color: "emerald", collapsed: false }],
      activeTabId: cssTab.id,
    });

    render(<CssAdapter tab={cssTab} />);

    expect(screen.queryByText("Target HTML Template")).not.toBeInTheDocument();
    expect(screen.getByText("target.html")).toBeInTheDocument();
    expect(screen.getByText("via <link>")).toBeInTheDocument();

    const iframe = screen.getByTitle("CSS Preview Sandbox") as HTMLIFrameElement;
    expect(iframe.getAttribute("srcdoc")).toContain(
      'data-scripta-linked-css="sample.css"',
    );
  });

  it("detaches standalone template into target.html inside a new TabGroup", () => {
    const cssTab = makeTab();
    useEditorStore.setState({ tabs: [cssTab], activeTabId: cssTab.id });

    render(<CssAdapter tab={cssTab} />);
    fireEvent.click(screen.getByRole("button", { name: /Detach to Group/i }));

    const state = useEditorStore.getState();
    expect(state.tabGroups).toHaveLength(1);
    const createdHtml = state.tabs.find((t) => t.name === "target.html");
    expect(createdHtml).toBeDefined();
    expect(createdHtml?.groupId).toBe(state.tabGroups[0].id);
    expect(createdHtml?.content).toContain('<link rel="stylesheet" href="sample.css" />');
    expect(state.activeTabId).toBe(createdHtml?.id);
  });

  it("persists standalone custom HTML edits in previewSessionStore", () => {
    const tab = makeTab();
    useEditorStore.setState({ tabs: [tab], activeTabId: tab.id });

    render(<CssAdapter tab={tab} />);
    const textarea = screen.getByPlaceholderText(/Enter custom HTML code/i);
    fireEvent.change(textarea, { target: { value: "<p>Custom!</p>" } });

    const session = usePreviewSessionStore.getState().sessions[tab.id];
    expect(session?.cssTemplateId).toBe("custom");
    expect(session?.cssCustomHtml).toBe("<p>Custom!</p>");
  });

  it("does not trigger an infinite headerActions update loop when grouped with HTML", () => {
    const htmlTab = makeTab({
      id: "html-1",
      name: "target.html",
      content:
        '<!DOCTYPE html><html><head><link rel="stylesheet" href="sample.css"></head><body><div class="hero">Hello</div></body></html>',
      language: "html",
      previewType: "html",
      groupId: "g1",
    });
    const cssTab = makeTab({ groupId: "g1" });

    useEditorStore.setState({
      tabs: [htmlTab, cssTab],
      tabGroups: [{ id: "g1", name: "Web", color: "emerald", collapsed: false }],
      activeTabId: cssTab.id,
    });

    const Host: React.FC = () => {
      const [actions, setActions] = useState<React.ReactNode>(null);
      return (
        <div>
          <div data-testid="header-actions">{actions}</div>
          <CssAdapter tab={cssTab} setHeaderActions={setActions} />
        </div>
      );
    };

    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      render(<Host />);
      expect(screen.getByTestId("header-actions")).toHaveTextContent("target.html");
      expect(consoleErrorSpy).not.toHaveBeenCalled();
    } finally {
      consoleErrorSpy.mockRestore();
    }
  });
});
