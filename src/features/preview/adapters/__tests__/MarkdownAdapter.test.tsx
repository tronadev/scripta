import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";

const renderMermaidDiagramMock = vi.hoisted(() => vi.fn());

vi.mock("../../../../core/utils/idbStorage", () => ({
  saveSettings: vi.fn().mockResolvedValue(undefined),
  loadSettings: vi.fn().mockResolvedValue(null),
}));

vi.mock("../../services/mermaidRenderService", async () => {
  const actual = await vi.importActual<
    typeof import("../../services/mermaidRenderService")
  >("../../services/mermaidRenderService");
  return {
    ...actual,
    renderMermaidDiagram: renderMermaidDiagramMock,
  };
});

import { act, fireEvent } from "@testing-library/react";
import { MarkdownAdapter } from "../MarkdownAdapter";
import { clearMermaidSvgCache } from "../../services/mermaidRenderService";
import { useSettingsStore } from "../../../settings/store/settingsStore";
import { useEditorStore } from "../../../tabs/store";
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
    clearMermaidSvgCache();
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

    // Switching back to light hits the LRU SVG cache (instant update, no extra render)
    expect(renderMermaidDiagramMock).toHaveBeenCalledTimes(2);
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
      expect(screen.getAllByTitle(/Copy or Export/i)).toHaveLength(2);
    });
  });

  it("caches Mermaid SVGs across unrelated text edits and adds copy headers to code blocks", async () => {
    renderMermaidDiagramMock.mockResolvedValue({
      svg: '<svg data-testid="cached-mermaid"><text>Cached</text></svg>',
    });

    const md1 = "Intro one\n\n```mermaid\nflowchart TD\nA-->B\n```\n\n```ts\nconst x = 1;\n```";
    const { rerender } = render(<MarkdownAdapter tab={makeMarkdownTab(md1)} />);

    await waitFor(() => {
      expect(screen.getByTestId("cached-mermaid")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Copy code block" })).toBeInTheDocument();
    });
    expect(renderMermaidDiagramMock).toHaveBeenCalledTimes(1);

    // Edit text outside the mermaid block -> cached SVG should be reused without re-render
    const md2 = "Intro two\n\n```mermaid\nflowchart TD\nA-->B\n```\n\n```ts\nconst x = 1;\n```";
    rerender(<MarkdownAdapter tab={makeMarkdownTab(md2)} />);

    await waitFor(() => {
      expect(screen.getByText("Intro two")).toBeInTheDocument();
    });
    expect(renderMermaidDiagramMock).toHaveBeenCalledTimes(1);
  });

  it("toggles GFM task list checkboxes back into the tab store when no editor pane is mounted", async () => {
    const md = "- [ ] Buy milk\n- [x] Read book";
    const tab = makeMarkdownTab(md);
    const updateSpy = vi
      .spyOn(useEditorStore.getState(), "updateTabContent")
      .mockImplementation(() => {});

    render(<MarkdownAdapter tab={tab} />);

    const checkboxes = await screen.findAllByRole("checkbox");
    expect(checkboxes).toHaveLength(2);
    expect(checkboxes[0]).not.toBeChecked();
    expect(checkboxes[1]).toBeChecked();

    fireEvent.click(checkboxes[0]);
    expect(updateSpy).toHaveBeenCalledWith(
      "md-1",
      "- [x] Buy milk\n- [x] Read book",
    );
    updateSpy.mockRestore();
  });

  it("renders non-destructive error banner with offset Jump to line button for invalid Mermaid block in Markdown", async () => {
    renderMermaidDiagramMock.mockRejectedValueOnce(
      new Error("Parse error on line 2"),
    );

    const md = "# Heading\n\n```mermaid\nflowchart TD\nbroken syntax\n```";
    render(<MarkdownAdapter tab={makeMarkdownTab(md)} />);

    expect(
      await screen.findByText("Parse error on line 2"),
    ).toBeInTheDocument();
    // Fence opens on line 3, Mermaid error on line 2 => document line 5
    expect(
      screen.getByRole("button", { name: "Jump to line 5" }),
    ).toBeInTheDocument();
  });

  it("re-renders embedded Mermaid diagrams when mermaidLook or mermaidFlowchartCurve changes", async () => {
    renderMermaidDiagramMock.mockImplementation(
      async (
        _code: string,
        options: { look?: string; flowchartCurve?: string },
      ) => ({
        svg: `<svg data-testid="look-svg" data-look="${options?.look}" data-curve="${options?.flowchartCurve}"></svg>`,
      }),
    );

    useSettingsStore.setState((s) => ({
      settings: {
        ...s.settings,
        mermaidTheme: "auto",
        mermaidLook: "classic",
        mermaidFlowchartCurve: "basis",
      },
    }));

    const md = "```mermaid\nflowchart TD\nA-->B\n```";
    render(<MarkdownAdapter tab={makeMarkdownTab(md)} />);

    await waitFor(() => {
      expect(screen.getByTestId("look-svg")).toHaveAttribute(
        "data-look",
        "classic",
      );
    });

    act(() => {
      useSettingsStore.setState((s) => ({
        settings: {
          ...s.settings,
          mermaidLook: "handDrawn",
          mermaidFlowchartCurve: "linear",
        },
      }));
    });

    await waitFor(() => {
      const svg = screen.getByTestId("look-svg");
      expect(svg).toHaveAttribute("data-look", "handDrawn");
      expect(svg).toHaveAttribute("data-curve", "linear");
    });
  });

  it("renders GFM alerts, KaTeX math, and exposes Preview header actions", async () => {
    const setHeaderActions = vi.fn();
    const md = "# Title\n\n> [!WARNING]\n> Watch out.\n\nMath: $E = mc^2$";

    const { container } = render(
      <MarkdownAdapter
        tab={makeMarkdownTab(md)}
        setHeaderActions={setHeaderActions}
      />,
    );

    await waitFor(() => {
      expect(container.querySelector(".md-alert-warning")).not.toBeNull();
      expect(container.querySelector(".katex")).not.toBeNull();
    });
    expect(setHeaderActions).toHaveBeenCalled();
  });

  it("renders friendly code language labels and syntax highlight tokens in preview", async () => {
    const md = [
      "# Scripta Markdown Sample",
      "",
      "```ts",
      "export function greet(name: string): string {",
      "  return `Hello, ${name}!`;",
      "}",
      "```",
    ].join("\n");

    const { container } = render(<MarkdownAdapter tab={makeMarkdownTab(md)} />);

    await waitFor(() => {
      const h1 = container.querySelector("h1");
      expect(h1?.textContent).toBe("Scripta Markdown Sample");
      expect(h1?.getAttribute("data-source-line")).toBe("1");
      expect(screen.getByText("TypeScript")).toBeInTheDocument();
      expect(container.querySelector(".md-tok-keyword")?.textContent).toBe("export");
    });
  });

  it("renders explicit tree blocks with icons, inline comments, collapse/expand, and Raw toggle", async () => {
    const md = [
      "```tree",
      "demo/",
      "├── src/",
      "│   └── app.ts # entry",
      "└── README.md",
      "```",
    ].join("\n");

    const { container } = render(<MarkdownAdapter tab={makeMarkdownTab(md)} />);

    await waitFor(() => {
      expect(container.querySelector(".md-tree-block")).not.toBeNull();
    });

    expect(screen.getByText("File Tree")).toBeInTheDocument();
    expect(screen.getByText("2 folders, 2 files")).toBeInTheDocument();
    expect(screen.getByText("entry")).toBeInTheDocument();

    // Collapse individual folder
    const srcBtn = screen.getByRole("button", { name: /src/i });
    expect(srcBtn).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(srcBtn);
    expect(srcBtn).toHaveAttribute("aria-expanded", "false");
    expect(srcBtn.closest(".md-tree-item")).toHaveAttribute(
      "data-collapsed",
      "true",
    );

    // Collapse all / Expand all
    const collapseAllBtn = screen.getByRole("button", {
      name: /collapse all folders/i,
    });
    fireEvent.click(collapseAllBtn);
    expect(
      screen.getByRole("button", { name: /expand all folders/i }),
    ).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: /expand all folders/i }),
    );
    expect(srcBtn).toHaveAttribute("aria-expanded", "true");

    // Toggle Raw / Tree view
    const rawBtn = screen.getByRole("button", { name: "Show raw tree text" });
    const treeView = container.querySelector<HTMLElement>(".md-tree-view")!;
    const rawPre = container.querySelector<HTMLElement>(".md-tree-block > pre")!;
    expect(treeView.hidden).toBe(false);
    expect(rawPre.hidden).toBe(true);

    fireEvent.click(rawBtn);
    expect(treeView.hidden).toBe(true);
    expect(rawPre.hidden).toBe(false);
    expect(
      screen.getByRole("button", { name: "Show rendered file tree" }),
    ).toBeInTheDocument();
  });

  it("auto-detects unlabeled Unicode trees and escapes XSS payloads in node names and comments", async () => {
    const md = [
      "```",
      "root/",
      "├── <img src=x onerror=window.__treeXss=1>.txt # <script>alert(1)</script>",
      "└── notes.md",
      "```",
    ].join("\n");

    const { container } = render(<MarkdownAdapter tab={makeMarkdownTab(md)} />);

    await waitFor(() => {
      expect(container.querySelector(".md-tree-block")).not.toBeNull();
    });

    expect(container.querySelector(".md-tree-view img")).toBeNull();
    expect(container.querySelector(".md-tree-view script")).toBeNull();
    expect(
      screen.getByText("<img src=x onerror=window.__treeXss=1>.txt"),
    ).toBeInTheDocument();
    expect(screen.getByText("<script>alert(1)</script>")).toBeInTheDocument();
  });

  it("preserves File Tree collapse state and Mermaid DOM node when unrelated blocks are edited", async () => {
    renderMermaidDiagramMock.mockResolvedValue({
      svg: '<svg data-testid="stable-mermaid"><text>Stable</text></svg>',
    });

    const buildDoc = (intro: string) =>
      [
        intro,
        "",
        "```mermaid",
        "flowchart TD",
        "A-->B",
        "```",
        "",
        "```tree",
        "workspace/",
        "├── src/",
        "│   └── main.ts",
        "└── README.md",
        "```",
      ].join("\n");

    const { rerender } = render(
      <MarkdownAdapter tab={makeMarkdownTab(buildDoc("First intro"))} />,
    );

    const mermaidEl = await screen.findByTestId("stable-mermaid");
    const srcBtn = await screen.findByRole("button", { name: /src/i });

    // Collapse the `src` folder in the File Tree
    fireEvent.click(srcBtn);
    expect(srcBtn).toHaveAttribute("aria-expanded", "false");

    // Edit an unrelated paragraph above both blocks
    rerender(
      <MarkdownAdapter tab={makeMarkdownTab(buildDoc("Updated intro paragraph"))} />,
    );

    await waitFor(() => {
      expect(screen.getByText("Updated intro paragraph")).toBeInTheDocument();
    });

    // Neither Mermaid SVG DOM node nor File Tree button was remounted or lost state
    expect(screen.getByTestId("stable-mermaid")).toBe(mermaidEl);
    expect(screen.getByRole("button", { name: /src/i })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    expect(renderMermaidDiagramMock).toHaveBeenCalledTimes(1);
  });
});
