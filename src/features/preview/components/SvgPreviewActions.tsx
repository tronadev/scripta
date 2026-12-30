import React from "react";
import {
  ChevronDown,
  Code2,
  Grid,
  Maximize2,
  Minimize2,
  Palette,
  SlidersHorizontal,
  SquareDashed,
  Scaling,
} from "lucide-react";
import type { VectorExportScale } from "../../../core/types/file.types";
import { DropdownMenu } from "../../../shared/components/DropdownMenu";
import { CanvasBackgroundMenuItems } from "./CanvasBackgroundMenu";
import {
  VECTOR_EXPORT_SCALE_OPTIONS,
  type VectorCanvasBackground,
} from "./vectorCanvasOptions";

interface SvgPreviewActionsProps {
  canvasBg: VectorCanvasBackground;
  exportScale: VectorExportScale;
  showViewBoxBounds: boolean;
  showWireframe: boolean;
  canTransformMarkup: boolean;
  onChangeCanvasBg: (bg: VectorCanvasBackground) => void;
  onChangeExportScale: (scale: VectorExportScale) => void;
  onToggleViewBoxBounds: () => void;
  onToggleWireframe: () => void;
  onFormat: () => void;
  onMinify: () => void;
  onOpenFullscreen: () => void;
}

/**
 * Header controls for standalone SVG preview, mirroring `MermaidPreviewActions`.
 * Groups per-tab canvas, inspection overlays, export scale, and format/minify actions
 * so Preferences stay minimal.
 */
export const SvgPreviewActions: React.FC<SvgPreviewActionsProps> = ({
  canvasBg,
  exportScale,
  showViewBoxBounds,
  showWireframe,
  canTransformMarkup,
  onChangeCanvasBg,
  onChangeExportScale,
  onToggleViewBoxBounds,
  onToggleWireframe,
  onFormat,
  onMinify,
  onOpenFullscreen,
}) => {
  return (
    <div className="flex items-center gap-1 select-none">
      <DropdownMenu
        align="right"
        className="min-w-[205px]"
        trigger={
          <button
            type="button"
            title="SVG display, inspection & markup options"
            aria-label="SVG Options"
            className="flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--bg-surface)] hover:bg-[var(--bg-tab-hover)] border border-[var(--border-color)] text-[0.6875rem] text-[var(--text-main)] hover:text-[var(--text-highlight)] transition-colors cursor-pointer"
          >
            <SlidersHorizontal className="w-3 h-3 text-[var(--accent)]" />
            <span className="hidden sm:inline font-medium">Options</span>
            <ChevronDown className="w-3 h-3 text-[var(--text-muted)]" />
          </button>
        }
      >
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

        <DropdownMenu.Sub
          label="Export Scale"
          icon={<Scaling className="w-3.5 h-3.5 text-[var(--accent)]" />}
          alignGutter
        >
          {VECTOR_EXPORT_SCALE_OPTIONS.map((opt) => (
            <DropdownMenu.Item
              key={opt.value}
              label={opt.label}
              checked={exportScale === opt.value}
              onSelect={() => onChangeExportScale(opt.value)}
            />
          ))}
        </DropdownMenu.Sub>

        <DropdownMenu.Separator />

        <DropdownMenu.Item
          label="Show ViewBox Bounds"
          icon={<SquareDashed className="w-3.5 h-3.5 text-[var(--accent)]" />}
          checked={showViewBoxBounds}
          onSelect={onToggleViewBoxBounds}
        />
        <DropdownMenu.Item
          label="Element Outlines"
          icon={<Grid className="w-3.5 h-3.5 text-[var(--accent-blue)]" />}
          checked={showWireframe}
          onSelect={onToggleWireframe}
        />

        <DropdownMenu.Separator />

        <DropdownMenu.Item
          label="Format SVG"
          icon={<Code2 className="w-3.5 h-3.5 text-[var(--accent-purple)]" />}
          disabled={!canTransformMarkup}
          onSelect={onFormat}
        />
        <DropdownMenu.Item
          label="Minify SVG"
          icon={<Minimize2 className="w-3.5 h-3.5 text-[var(--text-muted)]" />}
          disabled={!canTransformMarkup}
          onSelect={onMinify}
        />
      </DropdownMenu>

      <button
        type="button"
        onClick={onOpenFullscreen}
        title="Open fullscreen"
        aria-label="Open SVG fullscreen"
        className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-highlight)] hover:bg-[var(--bg-surface-elevated)] transition-colors cursor-pointer"
      >
        <Maximize2 className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
