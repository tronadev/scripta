import React from "react";
import {
  Palette,
  PenTool,
  SlidersHorizontal,
  Spline,
  SunMoon,
} from "lucide-react";
import type {
  MermaidFlowchartCurve,
  MermaidLook,
  MermaidTheme,
} from "../../../core/types/file.types";
import { DropdownMenu } from "../../../shared/components/DropdownMenu";
import {
  MERMAID_CURVE_OPTIONS,
  MERMAID_LOOK_OPTIONS,
  MERMAID_THEME_OPTIONS,
} from "../services/mermaidRenderService";
import { CanvasBackgroundMenuItems } from "./CanvasBackgroundMenu";
import type { VectorCanvasBackground } from "./vectorCanvasOptions";

interface MermaidPreviewActionsProps {
  mermaidTheme: MermaidTheme;
  mermaidLook: MermaidLook;
  mermaidFlowchartCurve: MermaidFlowchartCurve;
  canvasBg: VectorCanvasBackground;
  onChangeTheme: (theme: MermaidTheme) => void;
  onChangeLook: (look: MermaidLook) => void;
  onChangeCurve: (curve: MermaidFlowchartCurve) => void;
  onChangeCanvasBg: (bg: VectorCanvasBackground) => void;
}

/**
 * Compact icon-only options dropdown for standalone Mermaid preview.
 * Placed between Export and Print on the PreviewPanel header bar.
 */
export const MermaidPreviewActions: React.FC<MermaidPreviewActionsProps> = ({
  mermaidTheme,
  mermaidLook,
  mermaidFlowchartCurve,
  canvasBg,
  onChangeTheme,
  onChangeLook,
  onChangeCurve,
  onChangeCanvasBg,
}) => {
  const themeLabel =
    MERMAID_THEME_OPTIONS.find((t) => t.value === mermaidTheme)?.label ??
    "Auto";

  return (
    <DropdownMenu
      align="right"
      openOnHover
      trigger={
        <button
          type="button"
          title={`Mermaid options (Theme: ${themeLabel})`}
          aria-label="Mermaid Options"
          className="p-1 rounded text-[var(--accent)] hover:bg-[var(--bg-surface-elevated)] transition-colors cursor-pointer"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
        </button>
      }
    >
      <DropdownMenu.Sub
        label="Theme"
        icon={<SunMoon className="w-3.5 h-3.5 text-[var(--accent)]" />}
        alignGutter
      >
        {MERMAID_THEME_OPTIONS.map((opt) => (
          <DropdownMenu.Item
            key={opt.value}
            label={opt.label}
            checked={mermaidTheme === opt.value}
            closeOnSelect={false}
            onSelect={() => onChangeTheme(opt.value)}
          />
        ))}
      </DropdownMenu.Sub>

      <DropdownMenu.Sub
        label="Look"
        icon={<PenTool className="w-3.5 h-3.5 text-[var(--accent-purple)]" />}
        alignGutter
      >
        {MERMAID_LOOK_OPTIONS.map((opt) => (
          <DropdownMenu.Item
            key={opt.value}
            label={opt.label}
            checked={mermaidLook === opt.value}
            closeOnSelect={false}
            onSelect={() => onChangeLook(opt.value)}
          />
        ))}
      </DropdownMenu.Sub>

      <DropdownMenu.Sub
        label="Flowchart Curve"
        icon={<Spline className="w-3.5 h-3.5 text-[var(--accent-blue)]" />}
        alignGutter
      >
        {MERMAID_CURVE_OPTIONS.map((opt) => (
          <DropdownMenu.Item
            key={opt.value}
            label={opt.label}
            checked={mermaidFlowchartCurve === opt.value}
            closeOnSelect={false}
            onSelect={() => onChangeCurve(opt.value)}
          />
        ))}
      </DropdownMenu.Sub>

      <DropdownMenu.Separator />

      <DropdownMenu.Sub
        label="Canvas Background"
        icon={<Palette className="w-3.5 h-3.5 text-[var(--text-muted)]" />}
        alignGutter
      >
        <CanvasBackgroundMenuItems
          value={canvasBg}
          onChange={onChangeCanvasBg}
        />
      </DropdownMenu.Sub>
    </DropdownMenu>
  );
};
