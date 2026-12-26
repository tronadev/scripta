import React from "react";
import { useSettingsStore } from "../../store/settingsStore";
import type { JsonTheme } from "../../../../core/types/file.types";
import {
  SettingSelect,
  type SettingSelectOption,
} from "../../../../shared/components/SettingSelect";
import { JSON_THEMES } from "../../../../core/constants/jsonThemes";
import { APP_NAME } from "../../../../core/constants/app";

const jsonThemeOptions: SettingSelectOption<JsonTheme>[] = [
  {
    value: "default",
    label: "Catppuccin",
    icon: <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 inline-block" />,
  },
  {
    value: "onedark",
    label: "One Dark",
    icon: <span className="w-2.5 h-2.5 rounded-full bg-[#e06c75] inline-block" />,
  },
  {
    value: "dracula",
    label: "Dracula",
    icon: <span className="w-2.5 h-2.5 rounded-full bg-[#ff79c6] inline-block" />,
  },
  {
    value: "monokai",
    label: "Monokai Pro",
    icon: <span className="w-2.5 h-2.5 rounded-full bg-[#f92672] inline-block" />,
  },
  {
    value: "nord",
    label: "Nord",
    icon: <span className="w-2.5 h-2.5 rounded-full bg-[#88c0d0] inline-block" />,
  },
];

export const JsonTab: React.FC = () => {
  const settings = useSettingsStore((s) => s.settings);
  const updateSettings = useSettingsStore((s) => s.updateSettings);
  const currentJsonTheme = settings.jsonTheme || "default";
  const jsonColors = JSON_THEMES[currentJsonTheme] || JSON_THEMES.default;

  return (
    <div className="space-y-4 animate-fade-in">
      <div>
        <h3 className="text-xs font-semibold text-[var(--text-highlight)] uppercase tracking-wider mb-1.5">
          JSON Tree Viewer Theme
        </h3>

        <SettingSelect<JsonTheme>
          label="Syntax Theme"
          description="Highlight colors for JSON preview nodes."
          value={currentJsonTheme}
          options={jsonThemeOptions}
          triggerClassName="min-w-[10rem]"
          onChange={(jsonTheme: JsonTheme) => updateSettings({ jsonTheme })}
        />

        {/* Live JSON Sample Preview Box */}
        <div className="mt-3 p-4 rounded-md border border-[var(--border-color)] bg-[var(--bg-editor)] font-mono text-xs shadow-inner space-y-1 select-none">
          <div style={{ color: jsonColors.bracket }} className="font-bold">
            {"{"}
          </div>
          <div className="pl-4 flex items-center gap-1.5">
            <span style={{ color: jsonColors.key }}>"appName":</span>
            <span style={{ color: jsonColors.string }}>"{APP_NAME}"</span>
            <span style={{ color: jsonColors.bracket }}>,</span>
          </div>
          <div className="pl-4 flex items-center gap-1.5">
            <span style={{ color: jsonColors.key }}>"version":</span>
            <span style={{ color: jsonColors.number }}>1.2</span>
            <span style={{ color: jsonColors.bracket }}>,</span>
          </div>
          <div className="pl-4 flex items-center gap-1.5">
            <span style={{ color: jsonColors.key }}>"pwaEnabled":</span>
            <span style={{ color: jsonColors.boolean }} className="font-bold">
              true
            </span>
            <span style={{ color: jsonColors.bracket }}>,</span>
          </div>
          <div className="pl-4 flex items-center gap-1.5">
            <span style={{ color: jsonColors.key }}>"metadata":</span>
            <span
              style={{ color: jsonColors.nullValue }}
              className="font-semibold italic"
            >
              null
            </span>
            <span style={{ color: jsonColors.bracket }}>,</span>
          </div>
          <div className="pl-4 flex items-center gap-1.5">
            <span style={{ color: jsonColors.key }}>"tags":</span>
            <span style={{ color: jsonColors.bracket }} className="font-bold">
              [
            </span>
            <span
              style={{
                backgroundColor: jsonColors.countBadgeBg,
                color: jsonColors.countBadgeText,
                borderColor: jsonColors.countBadgeBorder,
              }}
              className="px-1.5 py-0.2 rounded border text-[0.625rem] font-semibold"
            >
              2 items
            </span>
            <span style={{ color: jsonColors.bracket }} className="font-bold">
              ]
            </span>
          </div>
          <div style={{ color: jsonColors.bracket }} className="font-bold">
            {"}"}
          </div>
        </div>
      </div>
    </div>
  );
};
