import { create } from "zustand";
import type {
  EditorSettings,
  ThemeMode,
  VectorExportScale,
} from "../../../core/types/file.types";
import { settingsRepository } from "../../../core/persistence";
import {
  TAB_BAR_WIDTH,
  clampTabBarWidth,
} from "../../../core/constants/tabBar";

export const MIN_UI_SCALE = 85;
export const MAX_UI_SCALE = 150;
export const DEFAULT_UI_SCALE = 100;

export const UI_SCALE_OPTIONS = [85, 90, 95, 100, 110, 125, 135, 150] as const;

export function clampUiScale(scale: number): number {
  if (!Number.isFinite(scale)) return DEFAULT_UI_SCALE;
  return Math.max(MIN_UI_SCALE, Math.min(MAX_UI_SCALE, Math.round(scale)));
}

/**
 * Applies the UI scale percentage via root font-size so rem-based typography
 * and spacing scale cleanly without breaking CodeMirror caret coordinates.
 */
export function applyUiScaleToDOM(scale: number = DEFAULT_UI_SCALE): void {
  if (typeof document === "undefined") return;
  const clamped = clampUiScale(scale);
  document.documentElement.style.fontSize = `${(16 * clamped) / 100}px`;
}

export function applyMenuIconsToDOM(colorful: boolean = true): void {
  if (typeof document === "undefined") return;
  if (colorful) {
    document.documentElement.removeAttribute("data-menu-icons");
  } else {
    document.documentElement.setAttribute("data-menu-icons", "monochrome");
  }
}

export const DEFAULT_SETTINGS: EditorSettings = {
  theme: "dark",
  uiScale: DEFAULT_UI_SCALE,
  fontSize: 14,
  tabSize: 2,
  lineWrapping: true,
  minimap: false,
  autoSave: false,
  previewWidthRatio: 0.5,
  tabBarPosition: "top",
  tabBarWidth: TAB_BAR_WIDTH.DEFAULT,
  tabBarWrap: false,
  showToolbar: true,
  showStatusBar: true,
  showTabBar: true,
  showLineNumbers: true,
  showWhitespace: false,
  autoCheckUpdates: true,
  checkUpdateInterval: 3,
  mermaidTheme: "auto",
  mermaidLook: "classic",
  mermaidFlowchartCurve: "basis",
  vectorExportScale: 2,
  tabIconTheme: "vibrant",
  jsonTheme: "default",
  jsonIndent: 2,
  jsonDefaultExpandDepth: 2,
  jsonDefaultView: "tree",
  jsonShowArrayIndices: true,
  jsonShowItemCounts: true,
  jsonSmartTypeCast: true,
  jsonSyntaxDiagnostics: true,
  jsonPathTooltip: true,
  previewPerfPreset: "balanced",
  autocompleteMode: "smart",
  cloudAutoSyncEnabled: false,
  cloudAutoSyncIntervalSec: 60,
  cloudAutoSyncProviderId: null,
  vaultAutoLockMinutes: 15,
  syncWorkspaceUrlAndTitle: false,
  colorfulMenuIcons: true,
  csvRainbowColors: true,
  csvColumnTooltip: true,
  csvSemanticHighlight: true,
  tableDefaultRowNumbers: true,
  tableDefaultPageSize: 50,
  findReplaceMode: "dialog",
  markdownHangingIndent: true,
  markdownCodeBlockHighlight: true,
  markdownScrollSync: "bidirectional",
  markdownClickToJump: true,
  markdownMaxWidth: "readable",
  markdownMathEnabled: true,
  markdownBreaks: false,
  markdownInteractiveCheckboxes: true,
};

/**
 * Applies the selected theme class to the <html> root element.
 * Respects OS media query '(prefers-color-scheme: dark)' when theme is 'system'.
 */
export function applyThemeToDOM(theme: ThemeMode): void {
  if (typeof document === "undefined") return;
  const isDark =
    theme === "dark" ||
    (theme === "system" &&
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches);

  if (isDark) {
    document.documentElement.classList.add("dark");
    document.documentElement.classList.remove("light");
  } else {
    document.documentElement.classList.add("light");
    document.documentElement.classList.remove("dark");
  }
}

let saveSettingsTimeout: ReturnType<typeof setTimeout> | null = null;
function debouncedSaveSettings(settings: EditorSettings): void {
  if (saveSettingsTimeout) clearTimeout(saveSettingsTimeout);
  saveSettingsTimeout = setTimeout(() => {
    void settingsRepository.save(settings);
  }, 500);
}

export interface SettingsStoreState {
  settings: EditorSettings;

  initSettings: () => Promise<void>;
  setTheme: (theme: ThemeMode) => void;
  setFontSize: (delta: number) => void;
  resetFontSize: () => void;
  setPreviewRatio: (ratio: number) => void;
  updateSettings: (partial: Partial<EditorSettings>) => void;
  toggleToolbar: () => void;
  toggleStatusBar: () => void;
  toggleTabBar: () => void;
  toggleLineWrapping: () => void;
  toggleLineNumbers: () => void;
  toggleWhitespace: () => void;
}

/**
 * Standalone Settings domain store (ISP + SRP).
 * Decoupled from `features/tabs` so settings consumers never depend on tab state.
 */
export const useSettingsStore = create<SettingsStoreState>((set) => ({
  settings: DEFAULT_SETTINGS,

  initSettings: async () => {
    try {
      const savedSettings = await settingsRepository.load();
      if (savedSettings) {
        const legacyScale = (
          savedSettings as { mermaidExportScale?: VectorExportScale }
        ).mermaidExportScale;
        const merged = {
          ...DEFAULT_SETTINGS,
          ...savedSettings,
          uiScale: clampUiScale(savedSettings.uiScale ?? DEFAULT_UI_SCALE),
          tabBarWidth: clampTabBarWidth(
            savedSettings.tabBarWidth ?? TAB_BAR_WIDTH.DEFAULT,
          ),
          vectorExportScale:
            savedSettings.vectorExportScale ?? legacyScale ?? 2,
        };
        set({ settings: merged });
        applyThemeToDOM(merged.theme || "dark");
        applyUiScaleToDOM(merged.uiScale);
        applyMenuIconsToDOM(merged.colorfulMenuIcons ?? true);
      } else {
        const storedTheme =
          (localStorage.getItem("theme-mode") as ThemeMode) || "dark";
        set((state) => ({
          settings: { ...state.settings, theme: storedTheme },
        }));
        applyThemeToDOM(storedTheme);
        applyUiScaleToDOM(DEFAULT_UI_SCALE);
        applyMenuIconsToDOM(true);
      }
    } catch {
      applyThemeToDOM("dark");
      applyUiScaleToDOM(DEFAULT_UI_SCALE);
      applyMenuIconsToDOM(true);
    }
  },

  setTheme: (theme) => {
    set((state) => {
      const nextSettings = { ...state.settings, theme };
      debouncedSaveSettings(nextSettings);
      return { settings: nextSettings };
    });
    localStorage.setItem("theme-mode", theme);
    applyThemeToDOM(theme);
  },

  setFontSize: (delta) => {
    set((state) => {
      const newSize = Math.max(
        10,
        Math.min(32, state.settings.fontSize + delta),
      );
      const nextSettings = { ...state.settings, fontSize: newSize };
      debouncedSaveSettings(nextSettings);
      return { settings: nextSettings };
    });
  },

  resetFontSize: () => {
    set((state) => {
      const nextSettings = { ...state.settings, fontSize: 14 };
      debouncedSaveSettings(nextSettings);
      return { settings: nextSettings };
    });
  },

  toggleToolbar: () => {
    set((state) => {
      const nextSettings = {
        ...state.settings,
        showToolbar: !state.settings.showToolbar,
      };
      debouncedSaveSettings(nextSettings);
      return { settings: nextSettings };
    });
  },

  toggleStatusBar: () => {
    set((state) => {
      const nextSettings = {
        ...state.settings,
        showStatusBar: !state.settings.showStatusBar,
      };
      debouncedSaveSettings(nextSettings);
      return { settings: nextSettings };
    });
  },

  toggleTabBar: () => {
    set((state) => {
      const nextSettings = {
        ...state.settings,
        showTabBar: !state.settings.showTabBar,
      };
      debouncedSaveSettings(nextSettings);
      return { settings: nextSettings };
    });
  },

  toggleLineWrapping: () => {
    set((state) => {
      const nextSettings = {
        ...state.settings,
        lineWrapping: !state.settings.lineWrapping,
      };
      debouncedSaveSettings(nextSettings);
      return { settings: nextSettings };
    });
  },

  toggleLineNumbers: () => {
    set((state) => {
      const nextSettings = {
        ...state.settings,
        showLineNumbers: !state.settings.showLineNumbers,
      };
      debouncedSaveSettings(nextSettings);
      return { settings: nextSettings };
    });
  },

  toggleWhitespace: () => {
    set((state) => {
      const nextSettings = {
        ...state.settings,
        showWhitespace: !state.settings.showWhitespace,
      };
      debouncedSaveSettings(nextSettings);
      return { settings: nextSettings };
    });
  },

  setPreviewRatio: (ratio) => {
    const clamped = Math.max(0.2, Math.min(0.8, ratio));
    set((state) => {
      const nextSettings = { ...state.settings, previewWidthRatio: clamped };
      debouncedSaveSettings(nextSettings);
      return { settings: nextSettings };
    });
  },

  updateSettings: (partial) => {
    set((state) => {
      const normalizedPartial: Partial<EditorSettings> = {
        ...partial,
        ...(partial.uiScale !== undefined
          ? { uiScale: clampUiScale(partial.uiScale) }
          : {}),
        ...(partial.tabBarWidth !== undefined
          ? { tabBarWidth: clampTabBarWidth(partial.tabBarWidth) }
          : {}),
      };
      const nextSettings = { ...state.settings, ...normalizedPartial };
      debouncedSaveSettings(nextSettings);
      if (normalizedPartial.theme) {
        localStorage.setItem("theme-mode", normalizedPartial.theme);
        applyThemeToDOM(normalizedPartial.theme);
      }
      if (normalizedPartial.uiScale !== undefined) {
        applyUiScaleToDOM(normalizedPartial.uiScale);
      }
      if (normalizedPartial.colorfulMenuIcons !== undefined) {
        applyMenuIconsToDOM(normalizedPartial.colorfulMenuIcons);
      }
      return { settings: nextSettings };
    });
  },
}));
