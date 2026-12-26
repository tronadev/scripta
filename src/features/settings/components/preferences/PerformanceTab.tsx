import React, { useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { useSettingsStore } from "../../store/settingsStore";
import type { PreviewType } from "../../../../core/types/file.types";
import {
  PREVIEW_PERF_PRESETS,
  PRESET_STEP_ORDER,
  getActivePreviewThreshold,
  formatBytes,
} from "../../../../core/constants/previewLimits";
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

export const PerformanceTab: React.FC = () => {
  const settings = useSettingsStore((s) => s.settings);
  const updateSettings = useSettingsStore((s) => s.updateSettings);
  const currentPerfPreset = settings.previewPerfPreset || "balanced";
  const activePresetConfig =
    PREVIEW_PERF_PRESETS[currentPerfPreset] || PREVIEW_PERF_PRESETS.balanced;
  const activePresetIndex = activePresetConfig.stepIndex;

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
          Split View Performance & Limits
        </h3>
        <p className="text-xs text-[var(--text-muted)] mb-4">
          Adjust soft thresholds according to hardware specs to automatically
          pause live preview in Split View when editing large files.
        </p>

        {/* Stepped Hardware Slider */}
        <div className="space-y-3.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--text-main)]">
              Hardware Profile Preset
            </span>
            <span className="text-xs font-semibold text-[var(--accent)]">
              {activePresetConfig.label} (
              {activePresetConfig.multiplier === Infinity
                ? "No Limits"
                : `${activePresetConfig.multiplier}x`}
              )
            </span>
          </div>

          <div className="space-y-2">
            <input
              type="range"
              min={0}
              max={3}
              step={1}
              value={activePresetIndex}
              aria-label="Hardware Profile Preset"
              onChange={(e) => {
                const nextPreset = PRESET_STEP_ORDER[Number(e.target.value)];
                if (nextPreset) {
                  updateSettings({ previewPerfPreset: nextPreset });
                }
              }}
              className="w-full h-2 bg-[var(--bg-tab-hover)] rounded appearance-none cursor-pointer accent-[var(--accent)]"
            />

            {/* Step Labels */}
            <div className="flex justify-between text-[0.625rem] font-mono text-[var(--text-muted)] px-0.5">
              {PRESET_STEP_ORDER.map((presetKey, idx) => (
                <button
                  key={presetKey}
                  type="button"
                  onClick={() =>
                    updateSettings({ previewPerfPreset: presetKey })
                  }
                  className={`hover:text-[var(--accent)] transition-colors cursor-pointer ${
                    activePresetIndex === idx
                      ? "text-[var(--accent)] font-bold"
                      : ""
                  }`}
                >
                  {PREVIEW_PERF_PRESETS[presetKey].label}
                </button>
              ))}
            </div>
          </div>

          <p className="text-[0.6875rem] text-[var(--text-muted)] bg-[var(--bg-surface)] px-3 py-2.5 rounded border border-[var(--border-subtle)] leading-relaxed">
            {activePresetConfig.description}
          </p>
        </div>

        {/* Active Soft Limits Breakdown (Collapsible DataTable) */}
        <div className="mt-4 border border-[var(--border-subtle)] rounded-md overflow-hidden bg-[var(--bg-editor)]">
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
