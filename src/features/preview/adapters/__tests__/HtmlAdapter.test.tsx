import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import type React from "react";

vi.mock("../../../../core/utils/idbStorage", () => ({
  saveSettings: vi.fn().mockResolvedValue(undefined),
  loadSettings: vi.fn().mockResolvedValue(null),
  saveSessionTabs: vi.fn().mockResolvedValue(undefined),
  loadSessionTabs: vi.fn().mockResolvedValue(null),
}));

import { HtmlAdapter } from "../HtmlAdapter";
import { useEditorStore } from "../../../tabs/store";
import type { FileTab } from "../../../../core/types/file.types";

function makeTab(overrides: Partial<FileTab> = {}): FileTab {
  return {
    id: "html-1",
    name: "index.html",
    content:
      '<!DOCTYPE html><html><head><link rel="stylesheet" href="style.css"></head><body><h1>Hi</h1></body></html>',
    savedContent: "",
    language: "html",
    isModified: false,
    encoding: "UTF-8",
    lineEnding: "LF",
    previewType: "html",
    ...overrides,
  };
}

describe("HtmlAdapter", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useEditorStore.setState({
      tabs: [],
      tabGroups: [],
      activeTabId: null,
      recentTabIds: [],
    });
  });

  it("inlines matching CSS from the same TabGroup and shows linked badge", () => {
    const htmlTab = makeTab({ groupId: "g1" });
    const sameGroupCss = makeTab({
      id: "css-1",
      name: "style.css",
      content: "h1 { color: #10b981; }",
      language: "css",
      previewType: "css",
      groupId: "g1",
    });
    const otherGroupCss = makeTab({
      id: "css-2",
      name: "other.css",
      content: "h1 { color: red; }",
      language: "css",
      previewType: "css",
      groupId: "g2",
    });

    useEditorStore.setState({
      tabs: [htmlTab, sameGroupCss, otherGroupCss],
      tabGroups: [
        { id: "g1", name: "App", color: "emerald", collapsed: false },
        { id: "g2", name: "Other", color: "blue", collapsed: false },
      ],
      activeTabId: htmlTab.id,
    });

    let capturedHeader: React.ReactNode = null;
    const setHeaderActions = (node: React.ReactNode) => {
      capturedHeader = node;
    };

    render(<HtmlAdapter tab={htmlTab} setHeaderActions={setHeaderActions} />);

    const iframe = screen.getByTitle("index.html") as HTMLIFrameElement;
    expect(iframe.getAttribute("srcdoc")).toContain("h1 { color: #10b981; }");
    expect(iframe.getAttribute("srcdoc")).not.toContain("color: red");

    // Re-render captured header actions to inspect the badge text.
    render(<>{capturedHeader}</>);
    expect(screen.getByText("1 CSS")).toBeInTheDocument();
  });

  it("does not inline CSS from a different TabGroup when HTML is ungrouped", () => {
    const htmlTab = makeTab();
    const cssTab = makeTab({
      id: "css-1",
      name: "style.css",
      content: "h1 { color: #10b981; }",
      language: "css",
      previewType: "css",
      groupId: "g1",
    });

    useEditorStore.setState({
      tabs: [htmlTab, cssTab],
      tabGroups: [{ id: "g1", name: "App", color: "emerald", collapsed: false }],
      activeTabId: htmlTab.id,
    });

    render(<HtmlAdapter tab={htmlTab} />);
    const iframe = screen.getByTitle("index.html") as HTMLIFrameElement;
    expect(iframe.getAttribute("srcdoc")).toContain(
      '<link rel="stylesheet" href="style.css">',
    );
    expect(iframe.getAttribute("srcdoc")).not.toContain("color: #10b981");
  });
});
