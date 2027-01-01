import React from "react";
import {
  Code2,
  Grid,
  Minimize2,
  Palette,
  SlidersHorizontal,
  SquareDashed,
} from "lucide-react";
import { DropdownMenu } from "../../../shared/components/DropdownMenu";
import { CanvasBackgroundMenuItems } from "./CanvasBackgroundMenu";
import type { VectorCanvasBackground } from "./vectorCanvasOptions";

interface SvgPreviewActionsProps {
  canvasBg: VectorCanvasBackground;
  showViewBoxBounds: boolean;
  showWireframe: boolean;
  canTransformMarkup: boolean;
  onChangeCanvasBg: (bg: VectorCanvasBackground) => void;
  onToggleViewBoxBounds: () => void;
  onToggleWireframe: () => void;
  onFormat: () => void;
  onMinify: () => void;
}

/**
 * Compact icon-only options dropdown for standalone SVG preview.
 * Placed between Export and Print on the PreviewPanel header bar.
 */
export const SvgPreviewActions: React.FC<SvgPreviewActionsProps> = ({
  canvasBg,
  showViewBoxBounds,
  showWireframe,
  canTransformMarkup,
  onChangeCanvasBg,
  onToggleViewBoxBounds,
  onToggleWireframe,
  onFormat,
  onMinify,
}) => {
  return (
    <DropdownMenu
      align="right"
      openOnHover
      mobilePresentation="sheet"
      mobileTitle="SVG Options"
      mobileBackdrop="light"
      className="min-w-[205px]"
      trigger={
        <button
          type="button"
          title="SVG options"
          aria-label="SVG Options"
          className="p-1 rounded text-[var(--accent)] hover:bg-[var(--bg-surface-elevated)] transition-colors cursor-pointer"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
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
  );
};
