import type {
  VectorExportBackground,
  VectorExportScale,
} from "../../../../core/types/file.types";

export interface ExpandedDiagram {
  svgContent: string;
  baseFileName: string;
  kind: "mermaid" | "svg";
  isDarkSurface?: boolean;
  exportScale?: VectorExportScale;
  exportBackground?: VectorExportBackground;
  showDataUriCopy?: boolean;
}
