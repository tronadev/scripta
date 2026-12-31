import React from "react";
import { DropdownMenu } from "../../../shared/components/DropdownMenu";
import {
  VECTOR_CANVAS_BG_OPTIONS,
  type VectorCanvasBackground,
} from "./vectorCanvasOptions";

interface CanvasBackgroundMenuItemsProps {
  value: VectorCanvasBackground;
  onChange: (nextBg: VectorCanvasBackground) => void;
}

/**
 * Shared dropdown menu items for switching vector preview canvas backgrounds.
 * Reused across SvgPreviewActions, MermaidPreviewActions, and VectorLightboxModal.
 */
export const CanvasBackgroundMenuItems: React.FC<
  CanvasBackgroundMenuItemsProps
> = ({ value, onChange }) => {
  return (
    <>
      {VECTOR_CANVAS_BG_OPTIONS.map((opt) => (
        <DropdownMenu.Item
          key={opt.value}
          label={opt.label}
          checked={value === opt.value}
          closeOnSelect={false}
          onSelect={() => onChange(opt.value)}
        />
      ))}
    </>
  );
};
