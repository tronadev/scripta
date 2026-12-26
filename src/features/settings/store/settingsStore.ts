import { create } from "zustand";
import type { EditorSettings, ThemeMode } from "../../../core/types/file.types";
import { settingsRepository } from "../../../core/persistence";

export const DEFAULT_SETTINGS: EditorSettings = {
  theme: "dark",
  fontSize: 14,
  tabSize: 2,
  lineWrapping: true,
  minimap: false,
  autoSave: false,
  previewWidthRatio: 0.5,
  tabBarPosition: "top",
  showToolbar: true,
  showStatusBar: true,
  showTabBar: true,
  showLineNumbers: true,
  showWhitespace: false,
  autoCheckUpdates: true,
  checkUpdateInterval: 3,
  mermaidTheme: "auto",
  tabIconTheme: "vibrant",
  jsonTheme: "default",
  previewPerfPreset: "balanced",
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
        const merged = { ...DEFAULT_SETTINGS, ...savedSettings };
        set({ settings: merged });
        applyThemeToDOM(merged.theme || "dark");
      } else {
        const storedTheme =
          (localStorage.getItem("theme-mode") as ThemeMode) || "dark";
        set((state) => ({
          settings: { ...state.settings, theme: storedTheme },
        }));
        applyThemeToDOM(storedTheme);
      }
    } catch {
      applyThemeToDOM("dark");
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
      const nextSettings = { ...state.settings, ...partial };
      debouncedSaveSettings(nextSettings);
      if (partial.theme) {
        localStorage.setItem("theme-mode", partial.theme);
        applyThemeToDOM(partial.theme);
      }
      return { settings: nextSettings };
    });
  },
}));
