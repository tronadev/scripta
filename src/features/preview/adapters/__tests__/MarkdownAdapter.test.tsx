import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";

const renderMermaidDiagramMock = vi.hoisted(() => vi.fn());

vi.mock("../../../../core/utils/idbStorage", () => ({
  saveSettings: vi.fn().mockResolvedValue(undefined),
  loadSettings: vi.fn().mockResolvedValue(null),
}));

vi.mock("../../services/mermaidExportService", () => ({
  renderMermaidDiagram: renderMermaidDiagramMock,
  exportSvgToFile: vi.fn(),
  exportSvgToRaster: vi.fn(),
}));

import { act } from "@testing-library/react";
import { MarkdownAdapter } from "../MarkdownAdapter";
import { useSettingsStore } from "../../../settings/store/settingsStore";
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

  it("re-renders embedded Mermaid diagrams immediately when app theme changes in auto mode", async () => {
    renderMermaidDiagramMock.mockImplementation(
      async (_code: string, _configuredTheme: string, appTheme: string) => ({
        svg: `<svg data-testid="mermaid-svg" data-theme="${appTheme}"><text>${appTheme}</text></svg>`,
      }),
    );

    useSettingsStore.setState((s) => ({
      settings: { ...s.settings, theme: "light", mermaidTheme: "auto" },
    }));

    const md = "```mermaid\nflowchart TD\nA-->B\n```";
    render(<MarkdownAdapter tab={makeMarkdownTab(md)} />);

    await waitFor(() => {
      expect(screen.getByTestId("mermaid-svg")).toHaveAttribute(
        "data-theme",
        "light",
      );
    });

    // Switch app theme light -> dark: existing rendered wrapper must re-render immediately
    act(() => {
      useSettingsStore.setState((s) => ({
        settings: { ...s.settings, theme: "dark" },
      }));
    });

    await waitFor(() => {
      expect(screen.getByTestId("mermaid-svg")).toHaveAttribute(
        "data-theme",
        "dark",
      );
    });

    // Switch app theme dark -> light again
    act(() => {
      useSettingsStore.setState((s) => ({
        settings: { ...s.settings, theme: "light" },
      }));
    });

    await waitFor(() => {
      expect(screen.getByTestId("mermaid-svg")).toHaveAttribute(
        "data-theme",
        "light",
      );
    });

    expect(renderMermaidDiagramMock).toHaveBeenCalledTimes(3);
  });

  it("opens and closes embedded Mermaid diagram fullscreen lightbox via button and Escape", async () => {
    renderMermaidDiagramMock.mockResolvedValueOnce({
      svg: '<svg data-testid="embed-svg" width="100%" viewBox="0 0 600 300"><text>Graph</text></svg>',
    });

    const md = "```mermaid\nflowchart LR\nA-->B\n```";
    render(<MarkdownAdapter tab={makeMarkdownTab(md)} />);

    const expandBtn = await screen.findByRole("button", {
      name: "Open diagram fullscreen",
    });
    act(() => {
      expandBtn.click();
    });

    expect(
      screen.getByRole("dialog", { name: "Mermaid diagram fullscreen preview" }),
    ).toBeInTheDocument();

    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    });

    expect(
      screen.queryByRole("dialog", {
        name: "Mermaid diagram fullscreen preview",
      }),
    ).not.toBeInTheDocument();
  });

  it("renders fenced svg code blocks and inline svg tags with Expand and Export toolbar", async () => {
    const md = [
      "```svg",
      '<svg data-testid="fenced-svg" width="120" height="60" viewBox="0 0 120 60"><rect width="120" height="60" /></svg>',
      "```",
      "",
      '<svg data-testid="inline-svg" width="100" height="50" viewBox="0 0 100 50"><circle cx="25" cy="25" r="20" /></svg>',
    ].join("\n");

    render(<MarkdownAdapter tab={makeMarkdownTab(md)} />);

    await waitFor(() => {
      expect(screen.getByTestId("fenced-svg")).toBeInTheDocument();
      expect(screen.getByTestId("inline-svg")).toBeInTheDocument();
    });

    await waitFor(() => {
      expect(
        screen.getAllByRole("button", { name: "Open diagram fullscreen" }),
      ).toHaveLength(2);
      expect(screen.getAllByRole("button", { name: /Export/i })).toHaveLength(
        2,
      );
    });
  });
});
