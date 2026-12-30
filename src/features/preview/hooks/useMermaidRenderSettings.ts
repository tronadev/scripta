import { useMemo } from "react";
import type {
  MermaidFlowchartCurve,
  MermaidLook,
  MermaidTheme,
  ThemeMode,
} from "../../../core/types/file.types";
import { useSettingsStore } from "../../settings/store/settingsStore";
import {
  isMermaidDarkSurface,
  type MermaidRenderOptions,
} from "../services/mermaidRenderService";
import { useSystemPrefersDark } from "./useSystemPrefersDark";

export interface MermaidRenderSettingsState {
  mermaidTheme: MermaidTheme;
  mermaidLook: MermaidLook;
  mermaidFlowchartCurve: MermaidFlowchartCurve;
  effectiveAppTheme: ThemeMode;
  isDarkSurface: boolean;
  renderOptions: MermaidRenderOptions;
  /** Stable string signature that changes whenever rendering output could change. */
  optionsSignature: string;
}

/**
 * Single source of truth for reactive Mermaid render settings across
 * `MermaidAdapter`, `MarkdownAdapter`, and `Preferences → MermaidTab`.
 */
export function useMermaidRenderSettings(): MermaidRenderSettingsState {
  const mermaidTheme = useSettingsStore((s) => s.settings.mermaidTheme) ?? "auto";
  const mermaidLook =
    useSettingsStore((s) => s.settings.mermaidLook) ?? "classic";
  const mermaidFlowchartCurve =
    useSettingsStore((s) => s.settings.mermaidFlowchartCurve) ?? "basis";
  const appTheme = useSettingsStore((s) => s.settings.theme);
  const systemPrefersDark = useSystemPrefersDark();

  const effectiveAppTheme: ThemeMode =
    appTheme === "system" ? (systemPrefersDark ? "dark" : "light") : appTheme;

  const isDarkSurface = isMermaidDarkSurface(mermaidTheme, effectiveAppTheme);

  const renderOptions = useMemo<MermaidRenderOptions>(
    () => ({
      theme: mermaidTheme,
      look: mermaidLook,
      flowchartCurve: mermaidFlowchartCurve,
    }),
    [mermaidTheme, mermaidLook, mermaidFlowchartCurve],
  );

  const optionsSignature = `${effectiveAppTheme}::${mermaidTheme}::${mermaidLook}::${mermaidFlowchartCurve}`;

  return {
    mermaidTheme,
    mermaidLook,
    mermaidFlowchartCurve,
    effectiveAppTheme,
    isDarkSurface,
    renderOptions,
    optionsSignature,
  };
}
