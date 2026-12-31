import React from "react";
import { useSettingsStore } from "../../store/settingsStore";
import {
  type JsonDefaultView,
  type JsonExpandDepth,
  type JsonIndentOption,
  type JsonTheme,
} from "../../../../core/types/file.types";
import {
  SettingSelect,
  type SettingSelectOption,
} from "../../../../shared/components/SettingSelect";
import { ToggleSwitch } from "../../../../shared/components/ToggleSwitch";
import {
  JSON_THEME_DEFINITIONS,
  JSON_THEME_KEYS,
  resolveJsonThemeColors,
} from "../../../../core/constants/jsonThemes";
import { APP_NAME, APP_VERSION } from "../../../../core/constants/app";
import { useSystemPrefersDark } from "../../../preview/hooks/useSystemPrefersDark";

const jsonThemeOptions: SettingSelectOption<JsonTheme>[] = JSON_THEME_KEYS.map(
  (key) => {
    const def = JSON_THEME_DEFINITIONS[key];
    return {
      value: key,
      label: def.name.replace(" / Scripta", ""),
      icon: (
        <span
          className="w-2.5 h-2.5 rounded-full inline-block"
          style={{ backgroundColor: def.swatch }}
        />
      ),
    };
  },
);

const expandDepthOptions: SettingSelectOption<JsonExpandDepth>[] = [
  { value: 0, label: "Root Only (0)" },
  { value: 1, label: "Level 1" },
  { value: 2, label: "Level 2" },
  { value: -1, label: "Expand All" },
];

const defaultViewOptions: SettingSelectOption<JsonDefaultView>[] = [
  { value: "tree", label: "Tree View" },
  { value: "auto-table", label: "Auto Table" },
];

const indentOptions: SettingSelectOption<JsonIndentOption>[] = [
  { value: 2, label: "2 Spaces" },
  { value: 4, label: "4 Spaces" },
  { value: "tab", label: "Tab" },
];

export const JsonTab: React.FC = () => {
  const settings = useSettingsStore((s) => s.settings);
  const updateSettings = useSettingsStore((s) => s.updateSettings);
  const systemPrefersDark = useSystemPrefersDark();

  const isDarkMode =
    settings.theme === "dark" ||
    (settings.theme === "system" && systemPrefersDark);

  const currentJsonTheme = settings.jsonTheme ?? "default";
  const jsonColors = resolveJsonThemeColors(currentJsonTheme, isDarkMode);

  const syntaxDiagnostics = settings.jsonSyntaxDiagnostics ?? true;
  const pathTooltip = settings.jsonPathTooltip ?? true;
  const defaultExpandDepth: JsonExpandDepth =
    settings.jsonDefaultExpandDepth ?? 2;
  const defaultView: JsonDefaultView = settings.jsonDefaultView ?? "tree";
  const showArrayIndices = settings.jsonShowArrayIndices ?? true;
  const showItemCounts = settings.jsonShowItemCounts ?? true;
  const jsonIndent: JsonIndentOption = settings.jsonIndent ?? 2;
  const smartTypeCast = settings.jsonSmartTypeCast ?? true;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* JSON Editor Section */}
      <div>
        <h3 className="text-xs font-semibold text-[var(--text-highlight)] uppercase tracking-wider mb-1.5">
          JSON Editor
        </h3>

        <ToggleSwitch
          label="Inline Syntax Diagnostics"
          description="Underline JSON syntax errors directly in CodeMirror 6 with hover details."
          checked={syntaxDiagnostics}
          onChange={(jsonSyntaxDiagnostics: boolean) =>
            updateSettings({ jsonSyntaxDiagnostics })
          }
        />

        <ToggleSwitch
          label="Cursor JSONPath Tooltip"
          description="Show a clickable JSONPath badge above the cursor (e.g. $.languages[0].id)."
          checked={pathTooltip}
          onChange={(jsonPathTooltip: boolean) =>
            updateSettings({ jsonPathTooltip })
          }
        />
      </div>

      {/* JSON Tree Viewer Section */}
      <div className="pt-4 border-t border-[var(--border-subtle)] space-y-1">
        <h3 className="text-xs font-semibold text-[var(--text-highlight)] uppercase tracking-wider mb-1.5">
          JSON Tree Viewer Theme
        </h3>

        <SettingSelect<JsonTheme>
          label="Syntax Theme"
          description="Highlight colors for JSON preview nodes (adapts automatically to Dark & Light modes)."
          value={currentJsonTheme}
          options={jsonThemeOptions}
          triggerClassName="min-w-[10rem]"
          onChange={(jsonTheme: JsonTheme) => updateSettings({ jsonTheme })}
        />

        <SettingSelect<JsonExpandDepth>
          label="Default Expand Depth"
          description="Initial expansion level when opening a JSON document in Tree View."
          value={defaultExpandDepth}
          options={expandDepthOptions}
          triggerClassName="min-w-[10rem]"
          onChange={(jsonDefaultExpandDepth: JsonExpandDepth) =>
            updateSettings({ jsonDefaultExpandDepth })
          }
        />

        <SettingSelect<JsonDefaultView>
          label="Default View Mode"
          description="Choose whether table-compatible JSON arrays open as Tree or Table by default."
          value={defaultView}
          options={defaultViewOptions}
          triggerClassName="min-w-[10rem]"
          onChange={(jsonDefaultView: JsonDefaultView) =>
            updateSettings({ jsonDefaultView })
          }
        />

        <ToggleSwitch
          label="Show Array Indices"
          description="Display numeric index prefixes (0:, 1:) next to array elements in Tree View."
          checked={showArrayIndices}
          onChange={(jsonShowArrayIndices: boolean) =>
            updateSettings({ jsonShowArrayIndices })
          }
        />

        <ToggleSwitch
          label="Show Item Counts"
          description="Display compact item count badges on collapsed objects and arrays."
          checked={showItemCounts}
          onChange={(jsonShowItemCounts: boolean) =>
            updateSettings({ jsonShowItemCounts })
          }
        />

        {/* Adaptive Live JSON Sample Preview Box */}
        <div
          aria-label="JSON theme preview"
          className="mt-3 p-4 rounded-md border border-[var(--border-color)] bg-[var(--bg-editor)] font-mono text-xs shadow-inner space-y-1 select-none"
        >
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
            <span style={{ color: jsonColors.string }}>"{APP_VERSION}"</span>
            <span style={{ color: jsonColors.bracket }}>,</span>
          </div>
          <div className="pl-4 flex items-center gap-1.5">
            <span style={{ color: jsonColors.key }}>"priority":</span>
            <span style={{ color: jsonColors.number }}>1</span>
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
            {showItemCounts && (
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
            )}
            <span style={{ color: jsonColors.bracket }} className="font-bold">
              ]
            </span>
            <span style={{ color: jsonColors.bracket }}>,</span>
          </div>
          <div className="pl-4 flex items-center gap-1.5">
            <span style={{ color: jsonColors.key }}>"sample":</span>
            <span style={{ color: jsonColors.bracket }} className="font-bold">
              [
            </span>
            {showArrayIndices && (
              <span style={{ color: jsonColors.key }} className="text-[0.6875rem]">
                0:
              </span>
            )}
            <span style={{ color: jsonColors.string }}>"tree"</span>
            <span style={{ color: jsonColors.bracket }} className="font-bold">
              ]
            </span>
          </div>
          <div style={{ color: jsonColors.bracket }} className="font-bold">
            {"}"}
          </div>
        </div>
      </div>

      {/* Formatting & Editing Section */}
      <div className="pt-4 border-t border-[var(--border-subtle)] space-y-1">
        <h3 className="text-xs font-semibold text-[var(--text-highlight)] uppercase tracking-wider mb-1.5">
          Formatting & Editing
        </h3>

        <SettingSelect<JsonIndentOption>
          label="Indentation"
          description="Used by Format JSON, Sort Keys, Copy Formatted JSON, and 2-way table edits."
          value={jsonIndent}
          options={indentOptions}
          triggerClassName="min-w-[8rem]"
          onChange={(nextIndent: JsonIndentOption) =>
            updateSettings({ jsonIndent: nextIndent })
          }
        />

        <ToggleSwitch
          label="Smart Type Casting (Table Edit)"
          description="Infer numbers, booleans, null, and nested JSON when editing cells (preserves leading-zero strings like 00123)."
          checked={smartTypeCast}
          onChange={(jsonSmartTypeCast: boolean) =>
            updateSettings({ jsonSmartTypeCast })
          }
        />

        <p className="pt-2 text-[0.6875rem] text-[var(--text-subtle)]">
          Table row numbers (#) and default page size are configured globally
          under{" "}
          <span className="font-medium text-[var(--text-muted)]">
            CSV &amp; Tables
          </span>
          .
        </p>
      </div>
    </div>
  );
};
