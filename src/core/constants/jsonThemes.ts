import type { JsonTheme } from "../types/file.types";

export interface JsonThemeColors {
  name: string;
  key: string;
  string: string;
  number: string;
  boolean: string;
  nullValue: string;
  bracket: string;
  countBadgeBg: string;
  countBadgeText: string;
  countBadgeBorder: string;
}

export interface JsonThemeDefinition {
  name: string;
  swatch: string;
  dark: JsonThemeColors;
  light: JsonThemeColors;
}

export const JSON_THEME_DEFINITIONS: Record<JsonTheme, JsonThemeDefinition> = {
  default: {
    name: "Catppuccin / Scripta",
    swatch: "var(--accent-blue)",
    dark: {
      name: "Catppuccin / Scripta",
      key: "#22d3ee",
      string: "#34d399",
      number: "#fbbf24",
      boolean: "#c084fc",
      nullValue: "#fb7185",
      bracket: "var(--text-subtle)",
      countBadgeBg: "var(--bg-surface-elevated)",
      countBadgeText: "var(--accent)",
      countBadgeBorder: "var(--border-subtle)",
    },
    light: {
      name: "Catppuccin / Scripta",
      key: "var(--accent-blue)",
      string: "var(--accent)",
      number: "var(--accent-yellow)",
      boolean: "var(--accent-purple)",
      nullValue: "var(--accent-red)",
      bracket: "var(--text-subtle)",
      countBadgeBg: "var(--bg-surface-elevated)",
      countBadgeText: "var(--accent)",
      countBadgeBorder: "var(--border-subtle)",
    },
  },
  onedark: {
    name: "One Dark",
    swatch: "#e06c75",
    dark: {
      name: "One Dark",
      key: "#e06c75",
      string: "#98c379",
      number: "#d19a66",
      boolean: "#56b6c2",
      nullValue: "#be5046",
      bracket: "#abb2bf",
      countBadgeBg: "rgba(224, 108, 117, 0.12)",
      countBadgeText: "#e06c75",
      countBadgeBorder: "rgba(224, 108, 117, 0.25)",
    },
    light: {
      name: "One Dark",
      key: "#c23b45",
      string: "#3e7d2d",
      number: "#9a5d10",
      boolean: "#0f7686",
      nullValue: "#a63a30",
      bracket: "#6b7280",
      countBadgeBg: "rgba(194, 59, 69, 0.08)",
      countBadgeText: "#c23b45",
      countBadgeBorder: "rgba(194, 59, 69, 0.25)",
    },
  },
  dracula: {
    name: "Dracula",
    swatch: "#ff79c6",
    dark: {
      name: "Dracula",
      key: "#ff79c6",
      string: "#f1fa8c",
      number: "#bd93f9",
      boolean: "#50fa7b",
      nullValue: "#ff5555",
      bracket: "#f8f8f2",
      countBadgeBg: "rgba(255, 121, 198, 0.12)",
      countBadgeText: "#ff79c6",
      countBadgeBorder: "rgba(255, 121, 198, 0.25)",
    },
    light: {
      name: "Dracula",
      key: "#b02a74",
      string: "#736a00",
      number: "#6d3ac4",
      boolean: "#1b7f43",
      nullValue: "#c92a2a",
      bracket: "#4b5563",
      countBadgeBg: "rgba(176, 42, 116, 0.08)",
      countBadgeText: "#b02a74",
      countBadgeBorder: "rgba(176, 42, 116, 0.25)",
    },
  },
  monokai: {
    name: "Monokai Pro",
    swatch: "#f92672",
    dark: {
      name: "Monokai Pro",
      key: "#f92672",
      string: "#e6db74",
      number: "#ae81ff",
      boolean: "#66d9ef",
      nullValue: "#fd971f",
      bracket: "#f8f8f2",
      countBadgeBg: "rgba(249, 38, 114, 0.12)",
      countBadgeText: "#f92672",
      countBadgeBorder: "rgba(249, 38, 114, 0.25)",
    },
    light: {
      name: "Monokai Pro",
      key: "#c2185b",
      string: "#6f6200",
      number: "#6a39c9",
      boolean: "#0c7491",
      nullValue: "#b35c00",
      bracket: "#4b5563",
      countBadgeBg: "rgba(194, 24, 91, 0.08)",
      countBadgeText: "#c2185b",
      countBadgeBorder: "rgba(194, 24, 91, 0.25)",
    },
  },
  nord: {
    name: "Nord",
    swatch: "#88c0d0",
    dark: {
      name: "Nord",
      key: "#88c0d0",
      string: "#a3be8c",
      number: "#b48ead",
      boolean: "#81a1c1",
      nullValue: "#bf616a",
      bracket: "#d8dee9",
      countBadgeBg: "rgba(136, 192, 208, 0.12)",
      countBadgeText: "#88c0d0",
      countBadgeBorder: "rgba(136, 192, 208, 0.25)",
    },
    light: {
      name: "Nord",
      key: "#2f6f85",
      string: "#4c6e3b",
      number: "#7c4d73",
      boolean: "#3b5f87",
      nullValue: "#9f3a44",
      bracket: "#526071",
      countBadgeBg: "rgba(47, 111, 133, 0.08)",
      countBadgeText: "#2f6f85",
      countBadgeBorder: "rgba(47, 111, 133, 0.25)",
    },
  },
};

export const JSON_THEME_KEYS: readonly JsonTheme[] = [
  "default",
  "onedark",
  "dracula",
  "monokai",
  "nord",
];

/**
 * Resolves adaptive JSON syntax colors for the active dark/light mode.
 */
export function resolveJsonThemeColors(
  theme: JsonTheme,
  isDark: boolean,
): JsonThemeColors {
  const def = JSON_THEME_DEFINITIONS[theme] ?? JSON_THEME_DEFINITIONS.default;
  return isDark ? def.dark : def.light;
}

/**
 * Backward-compatible dark palette map for callers that don't pass `isDark`.
 */
export const JSON_THEMES: Record<JsonTheme, JsonThemeColors> = {
  default: JSON_THEME_DEFINITIONS.default.dark,
  onedark: JSON_THEME_DEFINITIONS.onedark.dark,
  dracula: JSON_THEME_DEFINITIONS.dracula.dark,
  monokai: JSON_THEME_DEFINITIONS.monokai.dark,
  nord: JSON_THEME_DEFINITIONS.nord.dark,
};
