import type { TablePageSize } from "../../../core/types/file.types";
import { useSettingsStore } from "../../settings/store/settingsStore";

export interface TablePreviewSettings {
  csvSemanticHighlight: boolean;
  defaultRowNumbers: boolean;
  defaultPageSize: TablePageSize;
}

/**
 * Granular selector hook bridging global Preferences into table preview adapters,
 * keeping `DataTable` itself decoupled from `useSettingsStore`.
 */
export function useTablePreviewSettings(): TablePreviewSettings {
  const csvSemanticHighlight = useSettingsStore(
    (s) => s.settings.csvSemanticHighlight ?? true,
  );
  const defaultRowNumbers = useSettingsStore(
    (s) => s.settings.tableDefaultRowNumbers ?? true,
  );
  const defaultPageSize = useSettingsStore(
    (s) => s.settings.tableDefaultPageSize ?? 50,
  );

  return { csvSemanticHighlight, defaultRowNumbers, defaultPageSize };
}
