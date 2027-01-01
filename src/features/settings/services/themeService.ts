import { useSettingsStore, applyThemeToDOM } from "../store/settingsStore";
import type { ThemeMode } from "../../../core/types/file.types";

export { applyThemeToDOM };

export interface ThemeOptionItem {
  id: ThemeMode;
  label: string;
  description: string;
}

export const THEME_OPTIONS: readonly ThemeOptionItem[] = [
  {
    id: "dark",
    label: "Dark",
    description: "Sleek dark editor palette",
  },
  {
    id: "light",
    label: "Light",
    description: "Clean bright editor style",
  },
  {
    id: "system",
    label: "System",
    description: "Synchronize with OS theme",
  },
] as const;

/**
 * Sets the theme in the global settings store, local storage, and DOM.
 */
export function setThemeMode(theme: ThemeMode): void {
  useSettingsStore.getState().setTheme(theme);
}

/**
 * Cycles to the next theme in order: dark -> light -> system -> dark.
 */
export function cycleThemeMode(): void {
  const current = useSettingsStore.getState().settings.theme;
  if (current === "dark") setThemeMode("light");
  else if (current === "light") setThemeMode("system");
  else setThemeMode("dark");
}

/**
 * Subscribes to OS color-scheme changes when 'system' theme is active.
 */
export function initSystemThemeListener(): () => void {
  if (typeof window === "undefined") return () => {};

  const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
  const listener = () => {
    const currentTheme = useSettingsStore.getState().settings.theme;
    if (currentTheme === "system") {
      applyThemeToDOM("system");
    }
  };

  mediaQuery.addEventListener("change", listener);
  return () => mediaQuery.removeEventListener("change", listener);
}
