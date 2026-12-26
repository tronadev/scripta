import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";

vi.mock("../../../../core/utils/idbStorage", () => ({
  saveSettings: vi.fn().mockResolvedValue(undefined),
  loadSettings: vi.fn().mockResolvedValue(null),
}));

import { MarkdownAdapter } from "../MarkdownAdapter";
import type { FileTab } from "../../../../core/types/file.types";

function makeMarkdownTab(content: string): FileTab {
  return {
    id: "md-1",
    name: "doc.md",
    content,
    savedContent: content,
    language: "markdown",
    isModified: false,
    encoding: "UTF-8",
    lineEnding: "LF",
    previewType: "markdown",
  };
}

describe("MarkdownAdapter", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders EmptyState when content is empty or whitespace only", () => {
    render(<MarkdownAdapter tab={makeMarkdownTab("   \n\t  ")} />);
    expect(screen.getByText("Empty Markdown Document")).toBeInTheDocument();
  });

  it("renders headings, lists, and tables from Markdown", async () => {
    const md = [
      "# Scripta Guide",
      "",
      "- Item One",
      "- Item Two",
      "",
      "| Col A | Col B |",
      "| --- | --- |",
      "| 1 | 2 |",
    ].join("\n");

    render(<MarkdownAdapter tab={makeMarkdownTab(md)} />);

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { level: 1, name: "Scripta Guide" }),
      ).toBeInTheDocument();
    });
    expect(screen.getByText("Item One")).toBeInTheDocument();
    expect(screen.getByRole("table")).toBeInTheDocument();
  });

  it("sanitizes XSS payloads via DOMPurify before injecting HTML", async () => {
    const xssPayload = [
      "# Safe Title",
      "",
      "<script>window.__xssScript = true;</script>",
      "",
      '<img src="invalid.png" onerror="window.__xssImg = true" alt="pic" />',
      "",
      "[Click Me](javascript:alert(1))",
    ].join("\n");

    const { container } = render(
      <MarkdownAdapter tab={makeMarkdownTab(xssPayload)} />,
    );

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { level: 1, name: "Safe Title" }),
      ).toBeInTheDocument();
    });

    expect(container.querySelector("script")).toBeNull();
    const img = container.querySelector("img");
    expect(img).not.toBeNull();
    expect(img?.getAttribute("onerror")).toBeNull();

    const link = screen.getByText("Click Me");
    expect(link.getAttribute("href")).toBeNull();
  });
});
