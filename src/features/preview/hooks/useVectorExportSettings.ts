import { useCallback } from "react";
import type { VectorExportScale } from "../../../core/types/file.types";
import { useSettingsStore } from "../../settings/store/settingsStore";

/**
 * Single shared hook for reading and updating the global vector raster export scale
 * across SVG, Mermaid, Markdown embedded blocks, and VectorLightboxModal.
 */
export function useVectorExportSettings() {
  const exportScale: VectorExportScale =
    useSettingsStore((s) => s.settings.vectorExportScale) ?? 2;
  const updateSettings = useSettingsStore((s) => s.updateSettings);

  const setExportScale = useCallback(
    (nextScale: VectorExportScale) => {
      updateSettings({ vectorExportScale: nextScale });
    },
    [updateSettings],
  );

  return { exportScale, setExportScale };
}
