import React from "react";
import type {
  MarkdownReadingWidth,
  MarkdownScrollSyncMode,
} from "../../../../core/types/file.types";
import { useSettingsStore } from "../../store/settingsStore";
import { ToggleSwitch } from "../../../../shared/components/ToggleSwitch";
import {
  SettingSelect,
  type SettingSelectOption,
} from "../../../../shared/components/SettingSelect";

const scrollSyncOptions: SettingSelectOption<MarkdownScrollSyncMode>[] = [
  {
    value: "bidirectional",
    label: "Bidirectional (2-Way)",
    hint: "Sync both directions",
  },
  {
    value: "editor-to-preview",
    label: "Editor → Preview",
    hint: "One-way follow",
  },
  {
    value: "off",
    label: "Off",
    hint: "Independent scroll",
  },
];

const readingWidthOptions: SettingSelectOption<MarkdownReadingWidth>[] = [
  {
    value: "readable",
    label: "Readable (~78ch)",
    hint: "Centered column",
  },
  {
    value: "full",
    label: "Full Width",
    hint: "Span full pane",
  },
];

export const MarkdownTab: React.FC = () => {
  const settings = useSettingsStore((s) => s.settings);
  const updateSettings = useSettingsStore((s) => s.updateSettings);

  const hangingIndent = settings.markdownHangingIndent ?? true;
  const codeBlockHighlight = settings.markdownCodeBlockHighlight ?? true;
  const scrollSync: MarkdownScrollSyncMode =
    settings.markdownScrollSync ?? "bidirectional";
  const clickToJump = settings.markdownClickToJump ?? true;
  const readingWidth: MarkdownReadingWidth =
    settings.markdownMaxWidth ?? "readable";
  const mathEnabled = settings.markdownMathEnabled ?? true;
  const breaks = settings.markdownBreaks ?? false;
  const interactiveCheckboxes = settings.markdownInteractiveCheckboxes ?? true;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Markdown Editor Section */}
      <div>
        <h3 className="text-xs font-semibold text-[var(--text-highlight)] uppercase tracking-wider mb-1.5">
          Markdown Editor
        </h3>

        <ToggleSwitch
          label="List Hanging Indent"
          description="Align soft-wrapped list items beneath the item text instead of the bullet or checkbox (requires Word Wrap)."
          checked={hangingIndent}
          onChange={(markdownHangingIndent: boolean) =>
            updateSettings({ markdownHangingIndent })
          }
        />

        <ToggleSwitch
          label="Code Block Syntax Highlighting"
          description="Lazy-load syntax highlighters for fenced code blocks (JS, TS, HTML, CSS, JSON, Python, LaTeX) in CodeMirror 6."
          checked={codeBlockHighlight}
          onChange={(markdownCodeBlockHighlight: boolean) =>
            updateSettings({ markdownCodeBlockHighlight })
          }
        />
      </div>

      {/* Markdown Preview Section */}
      <div className="pt-4 border-t border-[var(--border-subtle)] space-y-1">
        <h3 className="text-xs font-semibold text-[var(--text-highlight)] uppercase tracking-wider mb-1.5">
          Markdown Preview
        </h3>

        <SettingSelect<MarkdownScrollSyncMode>
          label="Position Sync Mode"
          description="Synchronize scroll position between the Markdown editor and preview using source-line anchors."
          value={scrollSync}
          options={scrollSyncOptions}
          triggerClassName="min-w-[11rem]"
          onChange={(markdownScrollSync: MarkdownScrollSyncMode) =>
            updateSettings({ markdownScrollSync })
          }
        />

        <ToggleSwitch
          label="Double-Click to Jump to Source"
          description="Double-click any heading, paragraph, or block in preview to move the editor cursor to that line."
          checked={clickToJump}
          onChange={(markdownClickToJump: boolean) =>
            updateSettings({ markdownClickToJump })
          }
        />

        <SettingSelect<MarkdownReadingWidth>
          label="Reading Width"
          description="Choose a comfortable centered column or span the full preview pane."
          value={readingWidth}
          options={readingWidthOptions}
          triggerClassName="min-w-[11rem]"
          onChange={(markdownMaxWidth: MarkdownReadingWidth) =>
            updateSettings({ markdownMaxWidth })
          }
        />

        <ToggleSwitch
          label="Render Math Equations (KaTeX)"
          description="Lazy-load KaTeX for inline ($...$) and block ($$...$$) equations when present in the document."
          checked={mathEnabled}
          onChange={(markdownMathEnabled: boolean) =>
            updateSettings({ markdownMathEnabled })
          }
        />

        <ToggleSwitch
          label="GFM Soft Line Breaks"
          description="Render single newlines inside paragraphs as line breaks instead of spaces."
          checked={breaks}
          onChange={(markdownBreaks: boolean) =>
            updateSettings({ markdownBreaks })
          }
        />

        <ToggleSwitch
          label="Interactive Task Checkboxes"
          description="Toggle GFM checklist items directly in preview to update the source Markdown file."
          checked={interactiveCheckboxes}
          onChange={(markdownInteractiveCheckboxes: boolean) =>
            updateSettings({ markdownInteractiveCheckboxes })
          }
        />
      </div>
    </div>
  );
};
