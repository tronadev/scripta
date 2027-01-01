import React from "react";
import {
  TABLE_PAGE_SIZE_OPTIONS,
  type TablePageSize,
} from "../../../../core/types/file.types";
import { useSettingsStore } from "../../store/settingsStore";
import { ToggleSwitch } from "../../../../shared/components/ToggleSwitch";
import {
  SettingSelect,
  type SettingSelectOption,
} from "../../../../shared/components/SettingSelect";

const pageSizeOptions: SettingSelectOption<TablePageSize>[] =
  TABLE_PAGE_SIZE_OPTIONS.map((size) => ({
    value: size,
    label: size === -1 ? "All rows" : `${size} rows`,
  }));

export const CsvTab: React.FC = () => {
  const settings = useSettingsStore((s) => s.settings);
  const updateSettings = useSettingsStore((s) => s.updateSettings);

  const rainbowColors = settings.csvRainbowColors ?? true;
  const columnTooltip = settings.csvColumnTooltip ?? true;
  const semanticHighlight = settings.csvSemanticHighlight ?? true;
  const defaultRowNumbers = settings.tableDefaultRowNumbers ?? true;
  const defaultPageSize: TablePageSize = settings.tableDefaultPageSize ?? 50;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* CSV Editor Section */}
      <div>
        <h3 className="text-xs font-semibold text-[var(--text-highlight)] uppercase tracking-wider mb-1.5">
          CSV Editor
        </h3>

        <ToggleSwitch
          label="Rainbow CSV Coloring"
          description="Cycle subtle semantic colors across columns in CodeMirror 6 (header and error highlights stay active)."
          checked={rainbowColors}
          onChange={(csvRainbowColors: boolean) =>
            updateSettings({ csvRainbowColors })
          }
        />

        <ToggleSwitch
          label="Cursor Column Tooltip"
          description="Show a compact column name badge above the cursor when editing CSV data rows."
          checked={columnTooltip}
          onChange={(csvColumnTooltip: boolean) =>
            updateSettings({ csvColumnTooltip })
          }
        />

        {/* Compact Live Sample Preview */}
        <div
          aria-label="CSV editor preview"
          className="mt-3 p-3 rounded-md border border-[var(--border-color)] bg-[var(--bg-editor)] font-mono text-xs shadow-inner space-y-1 select-none"
        >
          <div className="px-1.5 py-0.5 rounded-t bg-[var(--bg-surface-elevated)] border-b border-[var(--border-color)] font-semibold">
            <span
              style={
                rainbowColors ? { color: "var(--accent-yellow)" } : undefined
              }
            >
              id
            </span>
            <span className="text-[var(--text-subtle)] opacity-75">,</span>
            <span
              style={rainbowColors ? { color: "var(--accent)" } : undefined}
            >
              name
            </span>
            <span className="text-[var(--text-subtle)] opacity-75">,</span>
            <span
              style={
                rainbowColors ? { color: "var(--accent-blue)" } : undefined
              }
            >
              active
            </span>
          </div>
          <div className="px-1.5 py-0.5 flex items-center flex-wrap gap-y-1">
            <span
              style={
                rainbowColors ? { color: "var(--accent-yellow)" } : undefined
              }
            >
              1
            </span>
            <span className="text-[var(--text-subtle)] opacity-75">,</span>
            <span
              style={rainbowColors ? { color: "var(--accent)" } : undefined}
            >
              Alice
            </span>
            <span className="text-[var(--text-subtle)] opacity-75">,</span>
            <span
              style={
                rainbowColors ? { color: "var(--accent-blue)" } : undefined
              }
            >
              true
            </span>
            {columnTooltip && (
              <span className="ml-2 px-1.5 py-0.5 rounded border border-[var(--border-color)] bg-[var(--bg-surface)] text-[0.625rem] text-[var(--text-highlight)]">
                Col 3: active
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Table Preview Section */}
      <div className="pt-4 border-t border-[var(--border-subtle)] space-y-1">
        <h3 className="text-xs font-semibold text-[var(--text-highlight)] uppercase tracking-wider mb-1.5">
          Table Preview
        </h3>

        <ToggleSwitch
          label="Semantic Cell Highlighting (CSV)"
          description="Highlight inferred booleans, numbers, empty cells, and nullish values (view-only, never alters the file)."
          checked={semanticHighlight}
          onChange={(csvSemanticHighlight: boolean) =>
            updateSettings({ csvSemanticHighlight })
          }
        />

        <ToggleSwitch
          label="Show Row Numbers (#) by Default"
          description="Display the pinned index column for CSV and JSON tables. Can still be overridden per tab in the footer."
          checked={defaultRowNumbers}
          onChange={(tableDefaultRowNumbers: boolean) =>
            updateSettings({ tableDefaultRowNumbers })
          }
        />

        <SettingSelect<TablePageSize>
          label="Default Page Size"
          description="Initial rows per page for CSV and JSON table previews when not overridden per tab."
          value={defaultPageSize}
          options={pageSizeOptions}
          triggerClassName="min-w-[8rem]"
          onChange={(tableDefaultPageSize: TablePageSize) =>
            updateSettings({ tableDefaultPageSize })
          }
        />
      </div>
    </div>
  );
};
