import React, { useState } from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("../../../../core/utils/idbStorage", () => ({
  saveSessionTabs: vi.fn().mockResolvedValue(undefined),
  loadSessionTabs: vi.fn().mockResolvedValue(null),
  saveSettings: vi.fn().mockResolvedValue(undefined),
  loadSettings: vi.fn().mockResolvedValue(null),
}));

import { SvgAdapter } from "../SvgAdapter";
import { useEditorStore } from "../../../tabs/store";
import { useSettingsStore } from "../../../settings/store/settingsStore";
import { usePreviewSessionStore } from "../../store/previewSessionStore";
import type { FileTab } from "../../../../core/types/file.types";

function makeSvgTab(content: string): FileTab {
  return {
    id: "svg-1",
    name: "sample.svg",
    content,
    savedContent: content,
    language: "svg",
    isModified: false,
    encoding: "UTF-8",
    lineEnding: "LF",
    previewType: "svg",
  };
}

const VALID_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180" width="320" height="180">
  <rect data-testid="rect-el" width="320" height="180" fill="#10b981" />
  <text x="20" y="40">Scripta</text>
</svg>`;

const SvgHarness: React.FC<{ tab: FileTab }> = ({ tab }) => {
  const [headerActions, setHeaderActions] = useState<React.ReactNode>(null);
  return (
    <div>
      <div data-testid="preview-header">{headerActions}</div>
      <SvgAdapter tab={tab} setHeaderActions={setHeaderActions} />
    </div>
  );
};

describe("SvgAdapter", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    useEditorStore.setState({
      tabs: [makeSvgTab("")],
      activeTabId: "svg-1",
    });
    usePreviewSessionStore.setState({ sessions: {} });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("renders EmptyState with starters and inserts Icon 24×24 on click", async () => {
    vi.useRealTimers();
    const user = userEvent.setup();
    render(<SvgAdapter tab={makeSvgTab("   ")} />);

    expect(screen.getByText("Empty SVG Document")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /\+ Icon 24×24/i }));

    expect(useEditorStore.getState().tabs[0].content).toContain(
      'viewBox="0 0 24 24"',
    );
  });

  it("renders valid SVG with inspector pill and preserves stale SVG on XML error", async () => {
    const { rerender } = render(<SvgHarness tab={makeSvgTab(VALID_SVG)} />);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(20);
    });

    expect(screen.getByTestId("rect-el")).toBeInTheDocument();
    const pill = screen.getByTestId("svg-inspector-pill");
    expect(pill.textContent).toContain("320 × 180");
    expect(pill.textContent).toContain("3 elements");

    rerender(
      <SvgHarness
        tab={makeSvgTab(
          `<svg xmlns="http://www.w3.org/2000/svg">\n  <rect width="10"\n</svg>`,
        )}
      />,
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(150);
    });

    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(screen.getByTestId("rect-el")).toBeInTheDocument();
  });

  it("renders danger EmptyState when initial SVG markup is invalid", async () => {
    render(<SvgHarness tab={makeSvgTab("<div>not svg</div>")} />);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(20);
    });

    expect(screen.getByText("Invalid SVG Markup")).toBeInTheDocument();
    expect(
      screen.getByText("Root element must be <svg>."),
    ).toBeInTheDocument();
  });

  it("toggles ViewBox Bounds, Element Outlines, and runs Minify/Format via Options menu", async () => {
    vi.useRealTimers();
    const user = userEvent.setup();
    useEditorStore.setState({
      tabs: [makeSvgTab(VALID_SVG)],
      activeTabId: "svg-1",
    });

    render(<SvgHarness tab={makeSvgTab(VALID_SVG)} />);
    const optionsBtn = await screen.findByRole("button", {
      name: "SVG Options",
    });
    expect(screen.getByTestId("rect-el")).toBeInTheDocument();

    await user.click(optionsBtn);
    await user.click(
      screen.getByRole("menuitem", { name: "Show ViewBox Bounds" }),
    );
    expect(usePreviewSessionStore.getState().sessions["svg-1"]?.svgShowViewBox).toBe(
      true,
    );

    await user.click(screen.getByRole("button", { name: "SVG Options" }));
    await user.click(
      screen.getByRole("menuitem", { name: "Element Outlines" }),
    );
    expect(
      usePreviewSessionStore.getState().sessions["svg-1"]?.svgShowWireframe,
    ).toBe(true);

    await user.click(screen.getByRole("button", { name: "SVG Options" }));
    await user.click(screen.getByRole("menuitem", { name: "Minify SVG" }));
    const minified = useEditorStore.getState().tabs[0].content;
    expect(minified).not.toContain("\n");
    expect(minified).toContain("<text");
  });

  it("places SVG Options icon after Export and updates global vectorExportScale from Export menu", async () => {
    vi.useRealTimers();
    const user = userEvent.setup();
    useSettingsStore.setState((s) => ({
      settings: { ...s.settings, vectorExportScale: 2 },
    }));

    render(<SvgHarness tab={makeSvgTab(VALID_SVG)} />);
    const optionsBtn = await screen.findByRole("button", {
      name: "SVG Options",
    });
    const exportBtn = screen.getAllByRole("button", { name: "Export" })[0];

    // Export button appears before Options icon button in DOM order
    expect(
      exportBtn.compareDocumentPosition(optionsBtn) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();

    await user.click(exportBtn);
    expect(screen.getByText(/Raster bg:/i)).toHaveTextContent("Transparent");
    await user.click(
      screen.getByRole("menuitem", { name: /Export Scale \(2x\)/i }),
    );
    const scale3x = await screen.findByRole("menuitem", { name: /3x/i });
    await user.click(scale3x);
    expect(useSettingsStore.getState().settings.vectorExportScale).toBe(3);
  });
});
