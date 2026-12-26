import { describe, it, expect, beforeEach, vi } from "vitest";

vi.mock("../../../../core/persistence", () => ({
  settingsRepository: {
    load: vi.fn().mockResolvedValue(null),
    save: vi.fn().mockResolvedValue(undefined),
  },
}));

import { DEFAULT_SETTINGS, useSettingsStore } from "../settingsStore";

describe("useSettingsStore", () => {
  beforeEach(() => {
    useSettingsStore.setState({ settings: { ...DEFAULT_SETTINGS } });
    document.documentElement.classList.remove("dark", "light");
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
});
