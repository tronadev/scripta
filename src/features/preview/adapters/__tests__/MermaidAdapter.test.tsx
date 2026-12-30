import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const renderMock = vi.hoisted(() => vi.fn());

vi.mock("../../../../core/utils/idbStorage", () => ({
  saveSessionTabs: vi.fn().mockResolvedValue(undefined),
  loadSessionTabs: vi.fn().mockResolvedValue(null),
  saveSettings: vi.fn().mockResolvedValue(undefined),
  loadSettings: vi.fn().mockResolvedValue(null),
}));

vi.mock("../../services/mermaidRenderService", async () => {
  const actual = await vi.importActual<
    typeof import("../../services/mermaidRenderService")
  >("../../services/mermaidRenderService");
  return {
    ...actual,
    renderMermaidDiagram: (
      code: string,
      options?: unknown,
      appTheme?: string,
    ) => renderMock(code, options, appTheme),
  };
});

import { MermaidAdapter } from "../MermaidAdapter";
import { useEditorStore } from "../../../tabs/store";
import { usePreviewSessionStore } from "../../store/previewSessionStore";
import type { FileTab } from "../../../../core/types/file.types";

function makeMermaidTab(content: string): FileTab {
  return {
    id: "mmd-1",
    name: "flow.mmd",
    content,
    savedContent: content,
    language: "mermaid",
    isModified: false,
    encoding: "UTF-8",
    lineEnding: "LF",
    previewType: "mermaid",
  };
}

describe("MermaidAdapter", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    useEditorStore.setState({
      tabs: [makeMermaidTab("")],
      activeTabId: "mmd-1",
    });
    usePreviewSessionStore.setState({ sessions: {} });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("renders EmptyState with starter templates and inserts Flowchart on click", async () => {
    vi.useRealTimers();
    const user = userEvent.setup();
    render(<MermaidAdapter tab={makeMermaidTab("   ")} />);

    expect(screen.getByText("Empty Mermaid Diagram")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /\+ Flowchart/i }));

    expect(useEditorStore.getState().tabs[0].content).toContain("flowchart TD");
  });

  it("renders debounced Mermaid SVG and preserves stale SVG on syntax error", async () => {
    renderMock.mockResolvedValueOnce({
      svg: '<svg data-testid="rendered-svg"><text>OK</text></svg>',
    });

    const { rerender } = render(
      <MermaidAdapter tab={makeMermaidTab("flowchart TD\nA-->B")} />,
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });
    expect(screen.getByTestId("rendered-svg")).toBeInTheDocument();

    // Subsequent syntax error should show InlineBanner with Jump to line while keeping last valid SVG
    renderMock.mockRejectedValueOnce(new Error("Parse error line 2"));
    rerender(<MermaidAdapter tab={makeMermaidTab("broken %%% syntax")} />);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });
    expect(screen.getByText("Parse error line 2")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Jump to line 2" }),
    ).toBeInTheDocument();
    expect(screen.getByTestId("rendered-svg")).toBeInTheDocument();
  });

  it("renders danger EmptyState when initial Mermaid syntax is invalid", async () => {
    renderMock.mockRejectedValueOnce(new Error("Unknown diagram type"));
    render(<MermaidAdapter tab={makeMermaidTab("invalid diagram")} />);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });
    expect(screen.getByText("Invalid Mermaid Syntax")).toBeInTheDocument();
    expect(screen.getByText("Unknown diagram type")).toBeInTheDocument();
  });

  it("applies natural pixel dimensions from viewBox so 100% width SVGs are not shrink-wrapped", async () => {
    renderMock.mockResolvedValueOnce({
      svg: '<svg data-testid="sized-svg" width="100%" style="max-width: 800px" viewBox="0 0 800 400"><text>Flow</text></svg>',
    });

    render(<MermaidAdapter tab={makeMermaidTab("flowchart LR\nA-->B")} />);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });

    const svgEl = screen.getByTestId("sized-svg");
    expect(svgEl.style.width).toBe("800px");
    expect(svgEl.style.height).toBe("400px");
    expect(svgEl.style.maxWidth).toBe("none");
    expect(
      screen.getByText("Drag to pan • Scroll or Pinch to zoom"),
    ).toBeInTheDocument();
  });
});
