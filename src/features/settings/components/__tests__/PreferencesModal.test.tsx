import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("../../../../core/utils/idbStorage", () => ({
  saveSettings: vi.fn().mockResolvedValue(undefined),
  loadSettings: vi.fn().mockResolvedValue(null),
}));

vi.mock("../../../preview/services/mermaidRenderService", async () => {
  const actual = await vi.importActual<
    typeof import("../../../preview/services/mermaidRenderService")
  >("../../../preview/services/mermaidRenderService");
  return {
    ...actual,
    renderMermaidDiagram: vi
      .fn()
      .mockResolvedValue({ svg: '<svg data-testid="pref-mermaid"></svg>' }),
  };
});

import { PreferencesModal } from "../PreferencesModal";
import { useSettingsStore } from "../../store/settingsStore";
import { dialog } from "../../../../shared/dialog/dialogStore";

describe("PreferencesModal", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useSettingsStore.setState((s) => ({
      settings: {
        ...s.settings,
        theme: "dark",
        uiScale: 100,
        mermaidTheme: "auto",
        jsonTheme: "default",
        jsonIndent: 2,
        jsonDefaultExpandDepth: 2,
        jsonDefaultView: "tree",
        jsonShowArrayIndices: true,
        jsonShowItemCounts: true,
        jsonSmartTypeCast: true,
        jsonSyntaxDiagnostics: true,
        jsonPathTooltip: true,
        csvRainbowColors: true,
        csvColumnTooltip: true,
        csvSemanticHighlight: true,
        tableDefaultRowNumbers: true,
        tableDefaultPageSize: 50,
        previewPerfPreset: "balanced",
      },
    }));
    document.documentElement.style.fontSize = "16px";
  });

  it("renders grouped sidebar sections and navigates between Mermaid, JSON Tree, and Performance", async () => {
    const user = userEvent.setup();
    render(<PreferencesModal isOpen={true} onClose={vi.fn()} />);

    // Group headers
    expect(screen.getByText("Workbench")).toBeInTheDocument();
    expect(screen.getByText("Previewers")).toBeInTheDocument();
    expect(screen.getAllByText("System").length).toBeGreaterThanOrEqual(1);

    // Navigate to Mermaid and pick Forest, Hand-Drawn, and Linear (no Export Defaults section)
    await user.click(screen.getByRole("button", { name: "Mermaid" }));
    expect(screen.getAllByText("Mermaid Diagram Theme").length).toBeGreaterThan(
      0,
    );
    expect(screen.queryByText("Export Defaults")).not.toBeInTheDocument();
    await user.click(
      screen.getAllByRole("button", { name: "Diagram Theme" })[0],
    );
    await user.click(screen.getByRole("menuitem", { name: /Forest/i }));
    expect(useSettingsStore.getState().settings.mermaidTheme).toBe("forest");

    await user.click(
      screen.getAllByRole("button", { name: "Diagram Look" })[0],
    );
    await user.click(screen.getByRole("menuitem", { name: /Hand-Drawn/i }));
    expect(useSettingsStore.getState().settings.mermaidLook).toBe("handDrawn");

    await user.click(
      screen.getAllByRole("button", { name: "Flowchart Curve" })[0],
    );
    await user.click(screen.getByRole("menuitem", { name: /Linear/i }));
    expect(useSettingsStore.getState().settings.mermaidFlowchartCurve).toBe(
      "linear",
    );

    // Navigate to JSON Tree and pick Dracula via dropdown
    await user.click(screen.getByRole("button", { name: "JSON Tree" }));
    expect(
      screen.getAllByText("JSON Tree Viewer Theme").length,
    ).toBeGreaterThan(0);
    await user.click(
      screen.getAllByRole("button", { name: "Syntax Theme" })[0],
    );
    await user.click(screen.getByRole("menuitem", { name: /Dracula/i }));
    expect(useSettingsStore.getState().settings.jsonTheme).toBe("dracula");

    // Navigate to Performance and switch preset via dropdown
    await user.click(screen.getByRole("button", { name: "Performance" }));
    expect(
      screen.getAllByText("Split View Performance & Limits").length,
    ).toBeGreaterThan(0);
    await user.click(
      screen.getAllByRole("button", { name: "Hardware Profile Preset" })[0],
    );
    await user.click(screen.getByRole("menuitem", { name: /Eco/i }));
    expect(useSettingsStore.getState().settings.previewPerfPreset).toBe("eco");
  });

  it("opens directly to initialCategory and resets jsonTheme to default", async () => {
    const user = userEvent.setup();
    vi.spyOn(dialog, "confirm").mockResolvedValueOnce(
      true as Awaited<ReturnType<typeof dialog.confirm>>,
    );

    useSettingsStore.setState((s) => ({
      settings: { ...s.settings, jsonTheme: "nord" },
    }));

    render(
      <PreferencesModal
        isOpen={true}
        onClose={vi.fn()}
        initialCategory="performance"
      />,
    );

    expect(
      screen.getAllByText("Split View Performance & Limits").length,
    ).toBeGreaterThan(0);

    await user.click(
      screen.getByRole("button", { name: /Reset All Settings/i }),
    );
    expect(useSettingsStore.getState().settings.jsonTheme).toBe("default");
    expect(useSettingsStore.getState().settings.uiScale).toBe(100);
    expect(document.documentElement.style.fontSize).toBe("16px");
  });

  it("changes UI Scale via trailing dropdown popover and applies root font-size", async () => {
    const user = userEvent.setup();
    render(<PreferencesModal isOpen={true} onClose={vi.fn()} />);

    const trigger = screen.getAllByRole("button", { name: "UI Scale" })[0];
    expect(trigger).toHaveTextContent("100%");

    await user.click(trigger);
    await user.click(screen.getByRole("menuitem", { name: /125%/i }));

    expect(useSettingsStore.getState().settings.uiScale).toBe(125);
    expect(document.documentElement.style.fontSize).toBe("20px");
  });

  it("switches Theme Mode via trailing segmented control", async () => {
    const user = userEvent.setup();
    render(<PreferencesModal isOpen={true} onClose={vi.fn()} />);

    const lightRadio = screen.getAllByRole("radio", { name: "Light" })[0];
    expect(lightRadio).toHaveAttribute("aria-checked", "false");

    await user.click(lightRadio);
    expect(useSettingsStore.getState().settings.theme).toBe("light");
    expect(lightRadio).toHaveAttribute("aria-checked", "true");

    const systemRadio = screen.getAllByRole("radio", { name: "System" })[0];
    await user.click(systemRadio);
    expect(useSettingsStore.getState().settings.theme).toBe("system");
  });

  it("changes Tab Bar Position and Tab File Icon Color in Layout tab", async () => {
    const user = userEvent.setup();
    render(<PreferencesModal isOpen={true} onClose={vi.fn()} />);

    await user.click(screen.getByRole("button", { name: "Layout" }));

    const leftRadio = screen.getAllByRole("radio", {
      name: "Left (Vertical)",
    })[0];
    await user.click(leftRadio);
    expect(useSettingsStore.getState().settings.tabBarPosition).toBe("left");

    const iconTrigger = screen.getAllByRole("button", {
      name: "Tab File Icon Color",
    })[0];
    await user.click(iconTrigger);
    await user.click(screen.getByRole("menuitem", { name: /Soft Pastel/i }));
    expect(useSettingsStore.getState().settings.tabIconTheme).toBe("pastel");
    expect(
      screen.getAllByLabelText("Tab File Icon Color preview")[0],
    ).toBeInTheDocument();
  });

  it("adjusts Font Size via stepper and Tab Size via segmented control in Editor tab", async () => {
    const user = userEvent.setup();
    useSettingsStore.setState((s) => ({
      settings: { ...s.settings, fontSize: 14, tabSize: 2 },
    }));

    render(<PreferencesModal isOpen={true} onClose={vi.fn()} />);

    await user.click(screen.getByRole("button", { name: "Editor & Fonts" }));

    await user.click(
      screen.getAllByRole("button", { name: "Increase Font Size" })[0],
    );
    expect(useSettingsStore.getState().settings.fontSize).toBe(15);

    await user.click(screen.getAllByRole("radio", { name: "4" })[0]);
    expect(useSettingsStore.getState().settings.tabSize).toBe(4);

    await user.click(screen.getAllByRole("radio", { name: "Manual" })[0]);
    expect(useSettingsStore.getState().settings.autocompleteMode).toBe("manual");
    expect(
      screen.getAllByText("Only open suggestions when you press Ctrl+Space.")[0],
    ).toBeInTheDocument();

    const smartRadio = screen.getAllByRole("radio", { name: "Smart" })[0];
    expect(smartRadio).toHaveAttribute(
      "title",
      "Auto-suggest in code & Mermaid; press Ctrl+Space in Markdown/Text.",
    );

    await user.click(screen.getAllByRole("radio", { name: "Off" })[0]);
    expect(useSettingsStore.getState().settings.autocompleteMode).toBe("off");
    expect(
      screen.getAllByText("Disable autocomplete suggestions in the main editor.")[0],
    ).toBeInTheDocument();
  });

  it("updates CSV & Tables preferences and restores them on Reset All Settings", async () => {
    const user = userEvent.setup();
    vi.spyOn(dialog, "confirm").mockResolvedValueOnce(
      true as Awaited<ReturnType<typeof dialog.confirm>>,
    );

    render(<PreferencesModal isOpen={true} onClose={vi.fn()} />);

    await user.click(screen.getByRole("button", { name: "CSV & Tables" }));
    expect(screen.getAllByText("CSV Editor").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Table Preview").length).toBeGreaterThan(0);

    await user.click(screen.getAllByText("Rainbow CSV Coloring")[0]);
    expect(useSettingsStore.getState().settings.csvRainbowColors).toBe(false);

    await user.click(screen.getAllByText("Cursor Column Tooltip")[0]);
    expect(useSettingsStore.getState().settings.csvColumnTooltip).toBe(false);

    await user.click(screen.getAllByText("Semantic Cell Highlighting (CSV)")[0]);
    expect(useSettingsStore.getState().settings.csvSemanticHighlight).toBe(
      false,
    );

    await user.click(screen.getAllByText("Show Row Numbers (#) by Default")[0]);
    expect(useSettingsStore.getState().settings.tableDefaultRowNumbers).toBe(
      false,
    );

    await user.click(
      screen.getAllByRole("button", { name: "Default Page Size" })[0],
    );
    await user.click(screen.getByRole("menuitem", { name: /100 rows/i }));
    expect(useSettingsStore.getState().settings.tableDefaultPageSize).toBe(100);

    await user.click(
      screen.getByRole("button", { name: /Reset All Settings/i }),
    );
    const reset = useSettingsStore.getState().settings;
    expect(reset.csvRainbowColors).toBe(true);
    expect(reset.csvColumnTooltip).toBe(true);
    expect(reset.csvSemanticHighlight).toBe(true);
    expect(reset.tableDefaultRowNumbers).toBe(true);
    expect(reset.tableDefaultPageSize).toBe(50);
  });

  it("updates Markdown preferences and restores them on Reset All Settings", async () => {
    const user = userEvent.setup();
    vi.spyOn(dialog, "confirm").mockResolvedValueOnce(
      true as Awaited<ReturnType<typeof dialog.confirm>>,
    );

    render(<PreferencesModal isOpen={true} onClose={vi.fn()} />);

    await user.click(screen.getByRole("button", { name: "Markdown" }));
    expect(screen.getAllByText("Markdown Editor").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Markdown Preview").length).toBeGreaterThan(0);

    await user.click(screen.getAllByText("List Hanging Indent")[0]);
    expect(useSettingsStore.getState().settings.markdownHangingIndent).toBe(false);

    await user.click(screen.getAllByText("Code Block Syntax Highlighting")[0]);
    expect(
      useSettingsStore.getState().settings.markdownCodeBlockHighlight,
    ).toBe(false);

    await user.click(
      screen.getAllByRole("button", { name: "Position Sync Mode" })[0],
    );
    await user.click(screen.getByRole("menuitem", { name: /Editor → Preview/i }));
    expect(useSettingsStore.getState().settings.markdownScrollSync).toBe(
      "editor-to-preview",
    );

    await user.click(
      screen.getAllByRole("button", { name: "Reading Width" })[0],
    );
    await user.click(screen.getByRole("menuitem", { name: /Full Width/i }));
    expect(useSettingsStore.getState().settings.markdownMaxWidth).toBe("full");

    await user.click(screen.getAllByText("Render Math Equations (KaTeX)")[0]);
    expect(useSettingsStore.getState().settings.markdownMathEnabled).toBe(false);

    await user.click(screen.getAllByText("GFM Soft Line Breaks")[0]);
    expect(useSettingsStore.getState().settings.markdownBreaks).toBe(true);

    await user.click(screen.getAllByText("Interactive Task Checkboxes")[0]);
    expect(
      useSettingsStore.getState().settings.markdownInteractiveCheckboxes,
    ).toBe(false);

    await user.click(
      screen.getByRole("button", { name: /Reset All Settings/i }),
    );
    const reset = useSettingsStore.getState().settings;
    expect(reset.markdownHangingIndent).toBe(true);
    expect(reset.markdownCodeBlockHighlight).toBe(true);
    expect(reset.markdownScrollSync).toBe("bidirectional");
    expect(reset.markdownClickToJump).toBe(true);
    expect(reset.markdownMaxWidth).toBe("readable");
    expect(reset.markdownMathEnabled).toBe(true);
    expect(reset.markdownBreaks).toBe(false);
    expect(reset.markdownInteractiveCheckboxes).toBe(true);
  });

  it("updates JSON preferences and restores them on Reset All Settings", async () => {
    const user = userEvent.setup();
    vi.spyOn(dialog, "confirm").mockResolvedValueOnce(
      true as Awaited<ReturnType<typeof dialog.confirm>>,
    );

    render(<PreferencesModal isOpen={true} onClose={vi.fn()} />);

    await user.click(screen.getByRole("button", { name: "JSON Tree" }));
    expect(screen.getAllByText("JSON Editor").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Formatting & Editing").length).toBeGreaterThan(
      0,
    );

    await user.click(screen.getAllByText("Inline Syntax Diagnostics")[0]);
    expect(useSettingsStore.getState().settings.jsonSyntaxDiagnostics).toBe(
      false,
    );

    await user.click(screen.getAllByText("Cursor JSONPath Tooltip")[0]);
    expect(useSettingsStore.getState().settings.jsonPathTooltip).toBe(false);

    await user.click(
      screen.getAllByRole("button", { name: "Default Expand Depth" })[0],
    );
    await user.click(screen.getByRole("menuitem", { name: /Level 1/i }));
    expect(useSettingsStore.getState().settings.jsonDefaultExpandDepth).toBe(1);

    await user.click(
      screen.getAllByRole("button", { name: "Indentation" })[0],
    );
    await user.click(screen.getByRole("menuitem", { name: /4 Spaces/i }));
    expect(useSettingsStore.getState().settings.jsonIndent).toBe(4);

    await user.click(screen.getAllByText("Show Array Indices")[0]);
    expect(useSettingsStore.getState().settings.jsonShowArrayIndices).toBe(
      false,
    );

    await user.click(
      screen.getByRole("button", { name: /Reset All Settings/i }),
    );
    const reset = useSettingsStore.getState().settings;
    expect(reset.jsonSyntaxDiagnostics).toBe(true);
    expect(reset.jsonPathTooltip).toBe(true);
    expect(reset.jsonDefaultExpandDepth).toBe(2);
    expect(reset.jsonDefaultView).toBe("tree");
    expect(reset.jsonIndent).toBe(2);
    expect(reset.jsonShowArrayIndices).toBe(true);
    expect(reset.jsonShowItemCounts).toBe(true);
    expect(reset.jsonSmartTypeCast).toBe(true);
  });
});
