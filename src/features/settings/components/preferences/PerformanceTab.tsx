import React, { useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { useSettingsStore } from "../../store/settingsStore";
import type { PreviewType } from "../../../../core/types/file.types";
import {
  PREVIEW_PERF_PRESETS,
  PRESET_STEP_ORDER,
  getActivePreviewThreshold,
  formatBytes,
  type PreviewPerformancePreset,
} from "../../../../core/constants/previewLimits";
import {
  SettingSelect,
  type SettingSelectOption,
} from "../../../../shared/components/SettingSelect";
import { DataTable } from "../../../preview/components/DataTable";

const PREVIEW_FORMATS: PreviewType[] = [
  "markdown",
  "mermaid",
  "json",
  "html",
  "svg",
  "css",
];

const LIMIT_COLUMNS = ["Format", "Max Lines", "Max File Size"];

const perfPresetOptions: SettingSelectOption<PreviewPerformancePreset>[] =
  PRESET_STEP_ORDER.map((presetKey) => {
    const config = PREVIEW_PERF_PRESETS[presetKey];
    return {
      value: presetKey,
      label: config.label,
      hint: config.multiplier === Infinity ? "No Limits" : `${config.multiplier}x`,
    };
  });

export const PerformanceTab: React.FC = () => {
  const settings = useSettingsStore((s) => s.settings);
  const updateSettings = useSettingsStore((s) => s.updateSettings);
  const currentPerfPreset = settings.previewPerfPreset || "balanced";
  const activePresetConfig =
    PREVIEW_PERF_PRESETS[currentPerfPreset] || PREVIEW_PERF_PRESETS.balanced;

  const [isDetailsExpanded, setIsDetailsExpanded] = useState(false);

  const limitRows = PREVIEW_FORMATS.map((format) => {
    const th = getActivePreviewThreshold(format, currentPerfPreset);
    return {
      Format: th.label,
      "Max Lines":
        th.maxLines === Infinity
          ? "∞ lines"
          : `${th.maxLines.toLocaleString()} lines`,
      "Max File Size":
        th.maxBytes === Infinity ? "Unlimited" : formatBytes(th.maxBytes),
    };
  });

  return (
    <div className="space-y-4 animate-fade-in">
      <div>
        <h3 className="text-xs font-semibold text-[var(--text-highlight)] uppercase tracking-wider mb-1.5">
          Split View Performance &amp; Limits
        </h3>

        <SettingSelect<PreviewPerformancePreset>
          label="Hardware Profile Preset"
          description={activePresetConfig.description}
          value={currentPerfPreset}
          options={perfPresetOptions}
          triggerClassName="min-w-[8.5rem]"
          onChange={(previewPerfPreset) =>
            updateSettings({ previewPerfPreset })
          }
        />

        {/* Active Soft Limits Breakdown (Collapsible DataTable) */}
        <div className="mt-3 border border-[var(--border-subtle)] rounded-md overflow-hidden bg-[var(--bg-editor)]">
          <button
            type="button"
            onClick={() => setIsDetailsExpanded((prev) => !prev)}
            className="w-full px-3 py-2 flex items-center justify-between bg-[var(--bg-surface)] hover:bg-[var(--bg-toolbar)] text-xs text-[var(--text-main)] transition-colors cursor-pointer select-none"
          >
            <div className="flex items-center gap-2">
              {isDetailsExpanded ? (
                <ChevronDown className="w-3.5 h-3.5 text-[var(--accent)]" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)]" />
              )}
              <span className="font-semibold text-[0.6875rem] uppercase tracking-wider text-[var(--text-highlight)]">
                Active Soft Limits Breakdown
              </span>
            </div>
          </button>

          {isDetailsExpanded && (
            <div className="p-3 border-t border-[var(--border-subtle)] space-y-3">
              <div className="rounded border border-[var(--border-color)] overflow-hidden shadow-xs">
                <DataTable
                  columns={LIMIT_COLUMNS}
                  rows={limitRows}
                  tableName="PreviewLimits"
                  isReadOnly={true}
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
