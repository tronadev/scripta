import React from "react";
import { Sparkles, Check, CircleDot, Palette } from "lucide-react";
import { useSettingsStore } from "../../store/settingsStore";
import type {
  SupportedLanguage,
  TabBarPosition,
  TabIconTheme,
} from "../../../../core/types/file.types";
import {
  SegmentedControl,
  type SegmentedControlOption,
} from "../../../../shared/components/SegmentedControl";
import {
  SettingSelect,
  type SettingSelectOption,
} from "../../../../shared/components/SettingSelect";
import { ToggleSwitch } from "../../../../shared/components/ToggleSwitch";
import { MdiIcon } from "../../../../shared/components/MdiIcon";
import { getFileIconConfig } from "../../../../core/constants/fileTypeIcons";
import { TAB_BAR_POSITION_OPTIONS } from "../../../../core/constants/tabBarPositions";

const PREVIEW_TABS: readonly {
  name: string;
  language: SupportedLanguage;
  saved: boolean;
  active?: boolean;
}[] = [
  { name: "notes.md", language: "markdown", saved: true, active: true },
  { name: "app.ts", language: "typescript", saved: true },
  { name: "data.json", language: "json", saved: true },
  { name: "index.html", language: "html", saved: true },
  { name: "Untitled", language: "plaintext", saved: false },
];

const tabBarOptions: readonly SegmentedControlOption<TabBarPosition>[] =
  TAB_BAR_POSITION_OPTIONS.map((opt) => ({
    value: opt.id,
    label: opt.label,
    icon: opt.icon,
  }));

const tabIconThemeOptions: SettingSelectOption<TabIconTheme>[] = [
  {
    value: "vibrant",
    label: "Vibrant Brand",
    icon: <Sparkles className="w-3.5 h-3.5 text-[var(--accent-yellow)]" />,
  },
  {
    value: "accent",
    label: "Theme Accent",
    icon: <Check className="w-3.5 h-3.5 text-[var(--accent)]" />,
  },
  {
    value: "monochrome",
    label: "Monochrome",
    icon: <CircleDot className="w-3.5 h-3.5 text-[var(--text-muted)]" />,
  },
  {
    value: "pastel",
    label: "Soft Pastel",
    icon: <Palette className="w-3.5 h-3.5 text-sky-400" />,
  },
];

export const LayoutTab: React.FC = () => {
  const settings = useSettingsStore((s) => s.settings);
  const updateSettings = useSettingsStore((s) => s.updateSettings);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Tab Bar Section */}
      <div>
        <h3 className="text-xs font-semibold text-[var(--text-highlight)] uppercase tracking-wider mb-1.5">
          Tab Bar
        </h3>

        <div className="flex items-center justify-between gap-4 py-2.5 px-1 select-none group">
          <div className="flex flex-col min-w-0">
            <span className="text-xs font-medium text-[var(--text-main)] group-hover:text-[var(--text-highlight)] transition-colors">
              Tab Bar Position
            </span>
            <span className="text-[0.6875rem] text-[var(--text-muted)] leading-normal mt-0.5">
              Place tabs on top or as a sidebar on desktop. Mobile always uses the right-side Tab Drawer.
            </span>
          </div>

          <SegmentedControl<TabBarPosition>
            ariaLabel="Tab Bar Position"
            iconOnly
            options={tabBarOptions}
            value={settings.tabBarPosition || "top"}
            onChange={(tabBarPosition: TabBarPosition) =>
              updateSettings({ tabBarPosition })
            }
          />
        </div>

        <ToggleSwitch
          label="Multi-row Tabs (Wrap)"
          description="Wrap horizontal tabs onto multiple rows (up to 4 visible rows before scrolling). Only applies when Tab Bar is on Top."
          checked={settings.tabBarWrap ?? false}
          disabled={(settings.tabBarPosition || "top") !== "top"}
          onChange={(tabBarWrap: boolean) => updateSettings({ tabBarWrap })}
        />

        <SettingSelect<TabIconTheme>
          label="Tab File Icon Color"
          description="Icon palette for saved file tabs."
          value={settings.tabIconTheme || "vibrant"}
          options={tabIconThemeOptions}
          triggerClassName="min-w-[9.5rem]"
          onChange={(tabIconTheme: TabIconTheme) =>
            updateSettings({ tabIconTheme })
          }
        />

        {/* Compact Live Tab Strip Preview */}
        <div
          aria-label="Tab File Icon Color preview"
          className="mt-2 flex items-center overflow-x-auto scrollbar-none rounded-sm border border-[var(--border-color)] bg-[var(--bg-toolbar)] select-none"
        >
          {PREVIEW_TABS.map((tab) => {
            const iconConfig = getFileIconConfig(
              tab.language,
              undefined,
              tab.name,
              settings.tabIconTheme || "vibrant",
            );
            const iconColor = tab.saved
              ? iconConfig.color
              : "var(--text-muted)";

            return (
              <div
                key={tab.name}
                className={`flex items-center gap-1.5 px-2.5 h-8 text-[0.6875rem] border-r border-[var(--border-subtle)] shrink-0 ${
                  tab.active
                    ? "bg-[var(--bg-editor)] text-[var(--text-highlight)] font-medium border-t-2 border-t-[var(--accent)]"
                    : "text-[var(--text-muted)]"
                }`}
              >
                <MdiIcon
                  path={iconConfig.path}
                  size={13}
                  color={iconColor}
                  className="w-3.5 h-3.5 shrink-0"
                />
                <span>{tab.name}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Clean Toggle Switches */}
      <div className="pt-4 border-t border-[var(--border-subtle)] space-y-1">
        <h3 className="text-xs font-semibold text-[var(--text-highlight)] uppercase tracking-wider mb-2">
          Interface Elements
        </h3>

        <ToggleSwitch
          label="Show Toolbar"
          description="Display quick action buttons (Open, Save, Cut, Copy, Zoom) below menu bar"
          checked={settings.showToolbar ?? true}
          onChange={(showToolbar: boolean) => updateSettings({ showToolbar })}
        />

        <ToggleSwitch
          label="Show Status Bar"
          description="Display line, column, encoding, and cursor statistics at the bottom"
          checked={settings.showStatusBar ?? true}
          onChange={(showStatusBar: boolean) =>
            updateSettings({ showStatusBar })
          }
        />
      </div>
    </div>
  );
};
