import React from "react";
import {
  ChevronDown,
  Maximize2,
  Palette,
  PenTool,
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
import {
  VECTOR_CANVAS_BG_OPTIONS,
  type VectorCanvasBackground,
} from "./vectorCanvasOptions";

interface MermaidPreviewActionsProps {
  mermaidTheme: MermaidTheme;
  mermaidLook: MermaidLook;
  mermaidFlowchartCurve: MermaidFlowchartCurve;
  canvasBg: VectorCanvasBackground;
  onChangeTheme: (theme: MermaidTheme) => void;
  onChangeLook: (look: MermaidLook) => void;
  onChangeCurve: (curve: MermaidFlowchartCurve) => void;
  onChangeCanvasBg: (bg: VectorCanvasBackground) => void;
  onOpenFullscreen: () => void;
}

export const MermaidPreviewActions: React.FC<MermaidPreviewActionsProps> = ({
  mermaidTheme,
  mermaidLook,
  mermaidFlowchartCurve,
  canvasBg,
  onChangeTheme,
  onChangeLook,
  onChangeCurve,
  onChangeCanvasBg,
  onOpenFullscreen,
}) => {
  const themeLabel =
    MERMAID_THEME_OPTIONS.find((t) => t.value === mermaidTheme)?.label ?? "Auto";

  return (
    <div className="flex items-center gap-1 select-none">
      <DropdownMenu
        align="right"
        trigger={
          <button
            type="button"
            title="Mermaid diagram style & canvas options"
            aria-label="Mermaid Diagram Options"
            className="flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--bg-surface)] hover:bg-[var(--bg-tab-hover)] border border-[var(--border-color)] text-[0.6875rem] text-[var(--text-main)] hover:text-[var(--text-highlight)] transition-colors cursor-pointer"
          >
            <Palette className="w-3 h-3 text-[var(--accent)]" />
            <span className="hidden sm:inline font-medium">{themeLabel}</span>
            <ChevronDown className="w-3 h-3 text-[var(--text-muted)]" />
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
          {VECTOR_CANVAS_BG_OPTIONS.map((opt) => (
            <DropdownMenu.Item
              key={opt.value}
              label={opt.label}
              checked={canvasBg === opt.value}
              onSelect={() => onChangeCanvasBg(opt.value)}
            />
          ))}
        </DropdownMenu.Sub>
      </DropdownMenu>

      <button
        type="button"
        onClick={onOpenFullscreen}
        title="Open fullscreen"
        aria-label="Open diagram fullscreen"
        className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-highlight)] hover:bg-[var(--bg-surface-elevated)] transition-colors cursor-pointer"
      >
        <Maximize2 className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
