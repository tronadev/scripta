import React from "react";
import { Moon, Sun, Monitor, RefreshCw } from "lucide-react";
import type { ThemeMode } from "../../../../core/types/file.types";
import { ToggleSwitch } from "../../../../shared/components/ToggleSwitch";
import {
  SettingSelect,
  type SettingSelectOption,
} from "../../../../shared/components/SettingSelect";
import {
  SegmentedControl,
  type SegmentedControlOption,
} from "../../../../shared/components/SegmentedControl";
import {
  DEFAULT_UI_SCALE,
  UI_SCALE_OPTIONS,
  useSettingsStore,
} from "../../store/settingsStore";
import { setThemeMode } from "../../services/themeService";

interface GeneralTabProps {
  onOpenUpdateModal?: () => void;
  onClosePreferences?: () => void;
}

const themeSegmentedOptions: readonly SegmentedControlOption<ThemeMode>[] = [
  {
    value: "system",
    label: "System",
    icon: <Monitor className="w-3.5 h-3.5" />,
  },
  {
    value: "light",
    label: "Light",
    icon: <Sun className="w-3.5 h-3.5" />,
  },
  {
    value: "dark",
    label: "Dark",
    icon: <Moon className="w-3.5 h-3.5" />,
  },
];

const UI_SCALE_HINTS: Partial<Record<(typeof UI_SCALE_OPTIONS)[number], string>> =
  {
    85: "Compact",
    90: "Dense",
    100: "Default",
    110: "Comfortable",
    125: "Large",
    150: "Max",
  };

const uiScaleSelectOptions: SettingSelectOption<number>[] = UI_SCALE_OPTIONS.map(
  (pct) => ({
    value: pct,
    label: `${pct}%`,
    hint: UI_SCALE_HINTS[pct],
  }),
);

export const GeneralTab: React.FC<GeneralTabProps> = ({
  onOpenUpdateModal,
  onClosePreferences,
}) => {
  const settings = useSettingsStore((s) => s.settings);
  const updateSettings = useSettingsStore((s) => s.updateSettings);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Appearance Section */}
      <div>
        <h3 className="text-xs font-semibold text-[var(--text-highlight)] uppercase tracking-wider mb-1.5">
          Appearance
        </h3>

        <div className="flex items-center justify-between gap-4 py-2.5 px-1 select-none group">
          <div className="flex flex-col min-w-0">
            <span className="text-xs font-medium text-[var(--text-main)] group-hover:text-[var(--text-highlight)] transition-colors">
              Theme Mode
            </span>
            <span className="text-[0.6875rem] text-[var(--text-muted)] leading-normal mt-0.5">
              Light, dark, or match your system
            </span>
          </div>

          <SegmentedControl<ThemeMode>
            ariaLabel="Theme Mode"
            iconOnly
            options={themeSegmentedOptions}
            value={settings.theme}
            onChange={(theme) => setThemeMode(theme)}
          />
        </div>

        <SettingSelect<number>
          label="UI Scale"
          description="Scale menus, toolbars, tabs, and dialogs (85%–150%)"
          value={settings.uiScale ?? DEFAULT_UI_SCALE}
          options={uiScaleSelectOptions}
          onChange={(uiScale) => updateSettings({ uiScale })}
        />

        <div className="pt-1">
          <ToggleSwitch
            label="Colorful Menu Icons"
            description="Show colored icons in dropdown and popup menus (disable for monochrome icons)"
            checked={settings.colorfulMenuIcons ?? true}
            onChange={(colorfulMenuIcons) =>
              updateSettings({ colorfulMenuIcons })
            }
          />
        </div>

        <div className="pt-1">
          <ToggleSwitch
            label="Workspace URL &amp; Tab Title"
            description="Sync active workspace to ?ws= for Back/Forward navigation and show Scripta - Workspace Name in the browser tab title"
            checked={settings.syncWorkspaceUrlAndTitle ?? false}
            onChange={(syncWorkspaceUrlAndTitle) =>
              updateSettings({ syncWorkspaceUrlAndTitle })
            }
          />
        </div>
      </div>

      {/* Updates Section */}
      <div className="pt-4 border-t border-[var(--border-subtle)] space-y-4">
        <div>
          <h3 className="text-xs font-semibold text-[var(--text-highlight)] uppercase tracking-wider mb-1.5">
            Application Updates
          </h3>
          <p className="text-xs text-[var(--text-muted)] mb-3">
            Verify new releases, manage offline cache, and configure automated background checks
          </p>

          <div className="pt-2 flex items-center justify-between gap-3">
            <div>
              <h4 className="text-xs font-semibold text-[var(--text-main)] flex items-center gap-1.5">
                <RefreshCw className="w-3.5 h-3.5 text-[var(--accent)]" />
                <span>Check for Updates</span>
              </h4>
              <p className="text-[0.6875rem] text-[var(--text-muted)] mt-0.5">
                Check latest version first, then optionally clear cached bundles and refresh
              </p>
            </div>
            <button
              onClick={() => {
                onClosePreferences?.();
                onOpenUpdateModal?.();
              }}
              className="px-3 py-1.5 rounded-sm border border-[var(--border-color)] hover:border-[var(--accent)] text-xs font-medium text-[var(--text-main)] hover:text-[var(--accent)] hover:bg-[var(--bg-tab-hover)] transition-all cursor-pointer shrink-0"
            >
              Check for updates
            </button>
          </div>
          <div className="pt-2">
            <ToggleSwitch
              label="Automatic Update Checks"
              description="Automatically check for updates every 3 hours in the background"
              checked={settings.autoCheckUpdates ?? true}
              onChange={(autoCheckUpdates) =>
                updateSettings({ autoCheckUpdates })
              }
            />
          </div>
        </div>
      </div>
    </div>
  );
};
