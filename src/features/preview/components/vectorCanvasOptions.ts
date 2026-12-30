import type { VectorExportScale } from "../../../core/types/file.types";

export type VectorCanvasBackground = "dots" | "checkerboard" | "light" | "dark";

export const VECTOR_CANVAS_BG_OPTIONS: ReadonlyArray<{
  value: VectorCanvasBackground;
  label: string;
}> = [
  { value: "dots", label: "Dots (Follow App)" },
  { value: "checkerboard", label: "Checkerboard" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

export const VECTOR_EXPORT_SCALE_OPTIONS: ReadonlyArray<{
  value: VectorExportScale;
  label: string;
}> = [
  { value: 1, label: "1x" },
  { value: 2, label: "2x (Retina)" },
  { value: 3, label: "3x (HiDPI)" },
  { value: 4, label: "4x (Print)" },
];
