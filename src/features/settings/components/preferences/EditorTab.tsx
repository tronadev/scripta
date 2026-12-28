import React from "react";
import type { AutocompleteMode } from "../../../../core/types/file.types";
import { useSettingsStore } from "../../store/settingsStore";
import { NumberStepper } from "../../../../shared/components/NumberStepper";
import {
  SegmentedControl,
  type SegmentedControlOption,
} from "../../../../shared/components/SegmentedControl";
import { ToggleSwitch } from "../../../../shared/components/ToggleSwitch";

const tabSizeOptions: readonly SegmentedControlOption<number>[] = [
  { value: 2, label: "2" },
  { value: 4, label: "4" },
  { value: 8, label: "8" },
];

const autocompleteModeOptions: readonly SegmentedControlOption<AutocompleteMode>[] =
  [
    { value: "smart", label: "Smart" },
    { value: "manual", label: "Manual" },
    { value: "off", label: "Off" },
  ];

export const EditorTab: React.FC = () => {
  const settings = useSettingsStore((s) => s.settings);
  const updateSettings = useSettingsStore((s) => s.updateSettings);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Typography & Indentation */}
      <div>
        <h3 className="text-xs font-semibold text-[var(--text-highlight)] uppercase tracking-wider mb-1.5">
          Typography &amp; Indentation
        </h3>

        <NumberStepper
          label="Font Size"
          description="Code editor font size (11px–28px)."
          value={settings.fontSize}
          min={11}
          max={28}
          unit="px"
          onChange={(fontSize: number) => updateSettings({ fontSize })}
        />

        <div className="flex items-center justify-between gap-4 py-2.5 px-1 select-none group">
          <div className="flex flex-col min-w-0">
            <span className="text-xs font-medium text-[var(--text-main)] group-hover:text-[var(--text-highlight)] transition-colors">
              Tab Size
            </span>
            <span className="text-[0.6875rem] text-[var(--text-muted)] leading-normal mt-0.5">
              Spaces inserted when pressing Tab.
            </span>
          </div>

          <SegmentedControl<number>
            ariaLabel="Tab Size"
            options={tabSizeOptions}
            value={settings.tabSize}
            onChange={(tabSize: number) => updateSettings({ tabSize })}
          />
        </div>
      </div>

      {/* Behavior Toggle Switches */}
      <div className="pt-4 border-t border-[var(--border-subtle)] space-y-1">
        <h3 className="text-xs font-semibold text-[var(--text-highlight)] uppercase tracking-wider mb-2">
          Behavior
        </h3>

        <ToggleSwitch
          label="Line Wrapping (Word Wrap)"
          description="Wrap long lines to fit within editor boundaries without horizontal scrolling"
          checked={settings.lineWrapping ?? true}
          onChange={(lineWrapping: boolean) => updateSettings({ lineWrapping })}
        />

        <ToggleSwitch
          label="Auto-Save to IndexedDB"
          description="Continuously preserve virtual workspace tabs and edits locally"
          checked={settings.autoSave ?? false}
          onChange={(autoSave: boolean) => updateSettings({ autoSave })}
        />

        <div className="flex items-center justify-between gap-4 py-2.5 px-1 select-none group">
          <div className="flex flex-col min-w-0">
            <span className="text-xs font-medium text-[var(--text-main)] group-hover:text-[var(--text-highlight)] transition-colors">
              Autocomplete
            </span>
            <span className="text-[0.6875rem] text-[var(--text-muted)] leading-normal mt-0.5">
              Auto-suggest in code languages; press Ctrl+Space in prose or Manual mode.
            </span>
          </div>

          <SegmentedControl<AutocompleteMode>
            ariaLabel="Autocomplete Mode"
            options={autocompleteModeOptions}
            value={settings.autocompleteMode ?? "smart"}
            onChange={(autocompleteMode: AutocompleteMode) =>
              updateSettings({ autocompleteMode })
            }
          />
        </div>
      </div>
    </div>
  );
};
