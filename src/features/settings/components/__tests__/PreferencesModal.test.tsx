import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("../../../../core/utils/idbStorage", () => ({
  saveSettings: vi.fn().mockResolvedValue(undefined),
  loadSettings: vi.fn().mockResolvedValue(null),
}));

vi.mock("../../../preview/services/mermaidExportService", () => ({
  renderMermaidDiagram: vi
    .fn()
    .mockResolvedValue({ svg: '<svg data-testid="pref-mermaid"></svg>' }),
  exportSvgToFile: vi.fn(),
  exportSvgToRaster: vi.fn(),
}));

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

    // Navigate to Mermaid
    await user.click(screen.getByRole("button", { name: "Mermaid" }));
    expect(screen.getAllByText("Mermaid Diagram Theme").length).toBeGreaterThan(
      0,
    );

    // Navigate to JSON Tree and pick Dracula
    await user.click(screen.getByRole("button", { name: "JSON Tree" }));
    expect(
      screen.getAllByText("JSON Tree Viewer Theme").length,
    ).toBeGreaterThan(0);
    await user.click(screen.getAllByText("Dracula")[0]);
    expect(useSettingsStore.getState().settings.jsonTheme).toBe("dracula");

    // Navigate to Performance and switch preset
    await user.click(screen.getByRole("button", { name: "Performance" }));
    expect(
      screen.getAllByText("Split View Performance & Limits").length,
    ).toBeGreaterThan(0);
    await user.click(screen.getAllByRole("button", { name: "Eco" })[0]);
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
      screen.getByRole("button", { name: /Reset Settings to Defaults/i }),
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
});
