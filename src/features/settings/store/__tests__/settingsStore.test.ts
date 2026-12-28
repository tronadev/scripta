import { describe, it, expect, beforeEach, vi } from "vitest";

vi.mock("../../../../core/persistence", () => ({
  settingsRepository: {
    load: vi.fn().mockResolvedValue(null),
    save: vi.fn().mockResolvedValue(undefined),
  },
}));

import {
  DEFAULT_SETTINGS,
  DEFAULT_UI_SCALE,
  applyUiScaleToDOM,
  clampUiScale,
  useSettingsStore,
} from "../settingsStore";

describe("useSettingsStore", () => {
  beforeEach(() => {
    useSettingsStore.setState({ settings: { ...DEFAULT_SETTINGS } });
    document.documentElement.classList.remove("dark", "light");
    document.documentElement.style.fontSize = "16px";
    localStorage.clear();
  });

  it("clamps fontSize and previewWidthRatio within valid bounds", () => {
    useSettingsStore.getState().setFontSize(100);
    expect(useSettingsStore.getState().settings.fontSize).toBe(32);

    useSettingsStore.getState().setFontSize(-100);
    expect(useSettingsStore.getState().settings.fontSize).toBe(10);

    useSettingsStore.getState().resetFontSize();
    expect(useSettingsStore.getState().settings.fontSize).toBe(14);

    useSettingsStore.getState().setPreviewRatio(0.05);
    expect(useSettingsStore.getState().settings.previewWidthRatio).toBe(0.2);

    useSettingsStore.getState().setPreviewRatio(0.95);
    expect(useSettingsStore.getState().settings.previewWidthRatio).toBe(0.8);
  });

  it("updates theme, DOM class, localStorage, and UI toggles", () => {
    useSettingsStore.getState().setTheme("light");
    expect(useSettingsStore.getState().settings.theme).toBe("light");
    expect(localStorage.getItem("theme-mode")).toBe("light");
    expect(document.documentElement.classList.contains("light")).toBe(true);

    useSettingsStore.getState().toggleToolbar();
    expect(useSettingsStore.getState().settings.showToolbar).toBe(false);

    useSettingsStore.getState().toggleLineWrapping();
    expect(useSettingsStore.getState().settings.lineWrapping).toBe(false);

    useSettingsStore.getState().toggleLineNumbers();
    expect(useSettingsStore.getState().settings.showLineNumbers).toBe(false);

    useSettingsStore.getState().toggleWhitespace();
    expect(useSettingsStore.getState().settings.showWhitespace).toBe(true);
  });

  it("clamps uiScale to 85-150 and updates root font-size", () => {
    expect(clampUiScale(50)).toBe(85);
    expect(clampUiScale(220)).toBe(150);
    expect(clampUiScale(Number.NaN)).toBe(DEFAULT_UI_SCALE);

    useSettingsStore.getState().updateSettings({ uiScale: 125 });
    expect(useSettingsStore.getState().settings.uiScale).toBe(125);
    expect(document.documentElement.style.fontSize).toBe("20px");

    useSettingsStore.getState().updateSettings({ uiScale: 200 });
    expect(useSettingsStore.getState().settings.uiScale).toBe(150);
    expect(document.documentElement.style.fontSize).toBe("24px");

    applyUiScaleToDOM(85);
    expect(document.documentElement.style.fontSize).toBe("13.6px");
  });

  it("defaults autocompleteMode to smart and persists updates", () => {
    expect(useSettingsStore.getState().settings.autocompleteMode).toBe("smart");

    useSettingsStore.getState().updateSettings({ autocompleteMode: "manual" });
    expect(useSettingsStore.getState().settings.autocompleteMode).toBe("manual");

    useSettingsStore.getState().updateSettings({ autocompleteMode: "off" });
    expect(useSettingsStore.getState().settings.autocompleteMode).toBe("off");
  });
});
