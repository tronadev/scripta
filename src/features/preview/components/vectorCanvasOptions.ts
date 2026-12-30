export type VectorCanvasBackground = "dots" | "light" | "dark";

export const VECTOR_CANVAS_BG_OPTIONS: ReadonlyArray<{
  value: VectorCanvasBackground;
  label: string;
}> = [
  { value: "dots", label: "Dots (Follow App)" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];
