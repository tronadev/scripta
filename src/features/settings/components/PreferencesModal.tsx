import React, { useState } from "react";
import {
  Sliders,
  Layout,
  Type,
  RotateCcw,
  Settings,
  FileText,
  Workflow,
  Braces,
  Table2,
  Gauge,
  HardDrive,
} from "lucide-react";
import { DEFAULT_UI_SCALE, useSettingsStore } from "../store/settingsStore";
import { ModalWrapper } from "../../../shared/components/ModalWrapper";
import { dialog } from "../../../shared/dialog/dialogStore";
import {
  ContinuousSectionModalLayout,
  type ContinuousSectionItem,
} from "../../../shared/components/ContinuousSectionModalLayout";
import {
  GeneralTab,
  LayoutTab,
  EditorTab,
  MarkdownTab,
  MermaidTab,
  JsonTab,
  CsvTab,
  PerformanceTab,
  ResourcesTab,
} from "./preferences";

export type SettingsCategory =
  | "general"
  | "layout"
  | "editor"
  | "markdown"
  | "mermaid"
  | "json"
  | "csv"
  | "performance"
  | "resources";

interface PreferencesModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenShortcutMapper?: () => void;
  onOpenUpdateModal?: () => void;
  initialCategory?: SettingsCategory;
}

export const PreferencesModal: React.FC<PreferencesModalProps> = ({
  isOpen,
  onClose,
  onOpenUpdateModal,
  initialCategory,
}) => {
  const updateSettings = useSettingsStore((s) => s.updateSettings);
  const [activeCategory, setActiveCategory] = useState<SettingsCategory>(
    initialCategory || "general",
  );
  const [prevInitialCategory, setPrevInitialCategory] =
    useState(initialCategory);

  if (initialCategory !== prevInitialCategory) {
    setPrevInitialCategory(initialCategory);
    setActiveCategory(initialCategory || "general");
  }

  const handleReset = async () => {
    const confirmed = await dialog.confirm({
      title: "Reset Settings to Defaults",
      message:
        "Are you sure you want to restore all preferences (theme, layout, preview, and editor settings) back to their default values?",
      confirmText: "Reset to Defaults",
      cancelText: "Cancel",
      variant: "warning",
      defaultFocus: "cancel",
    });
    if (!confirmed) return;

    updateSettings({
      theme: "dark",
      uiScale: DEFAULT_UI_SCALE,
      fontSize: 14,
      tabSize: 2,
      lineWrapping: true,
      minimap: false,
      autoSave: false,
      tabBarPosition: "top",
      tabBarWrap: false,
      showToolbar: true,
      showStatusBar: true,
      colorfulMenuIcons: true,
      mermaidTheme: "auto",
      mermaidLook: "classic",
      mermaidFlowchartCurve: "basis",
      vectorExportScale: 2,
      jsonTheme: "default",
      jsonIndent: 2,
      jsonDefaultExpandDepth: 2,
      jsonDefaultView: "tree",
      jsonShowArrayIndices: true,
      jsonShowItemCounts: true,
      jsonSmartTypeCast: true,
      jsonSyntaxDiagnostics: true,
      jsonPathTooltip: true,
      csvRainbowColors: true,
      csvColumnTooltip: true,
      csvSemanticHighlight: true,
      tableDefaultRowNumbers: true,
      tableDefaultPageSize: 50,
      findReplaceMode: "dialog",
      markdownHangingIndent: true,
      markdownCodeBlockHighlight: true,
      markdownScrollSync: "bidirectional",
      markdownClickToJump: true,
      markdownMaxWidth: "readable",
      markdownMathEnabled: true,
      markdownBreaks: false,
      markdownInteractiveCheckboxes: true,
      previewPerfPreset: "balanced",
    });
  };

  const sections: ContinuousSectionItem<SettingsCategory>[] = [
    {
      id: "general",
      group: "Workbench",
      label: "General",
      desc: "Theme palette, updates, and application preferences",
      icon: <Settings className="w-4 h-4" />,
      content: (
        <GeneralTab
          onOpenUpdateModal={onOpenUpdateModal}
          onClosePreferences={onClose}
        />
      ),
    },
    {
      id: "layout",
      group: "Workbench",
      label: "Layout",
      desc: "Tab bar position and workspace interface elements",
      icon: <Layout className="w-4 h-4" />,
      content: <LayoutTab />,
    },
    {
      id: "editor",
      group: "Workbench",
      label: "Editor & Fonts",
      desc: "Font size, indentation, word wrap, and auto-save",
      icon: <Type className="w-4 h-4" />,
      content: <EditorTab />,
    },
    {
      id: "markdown",
      group: "Previewers",
      label: "Markdown",
      desc: "Editor formatting, 2-way scroll sync, KaTeX math, and reading layout",
      icon: <FileText className="w-4 h-4" />,
      content: <MarkdownTab />,
    },
    {
      id: "mermaid",
      group: "Previewers",
      label: "Mermaid",
      desc: "Diagram color theme and live flowchart preview",
      icon: <Workflow className="w-4 h-4" />,
      content: <MermaidTab />,
    },
    {
      id: "json",
      group: "Previewers",
      label: "JSON Tree",
      desc: "Syntax colors for interactive JSON tree viewer",
      icon: <Braces className="w-4 h-4" />,
      content: <JsonTab />,
    },
    {
      id: "csv",
      group: "Previewers",
      label: "CSV & Tables",
      desc: "Rainbow CSV editor options and table preview defaults",
      icon: <Table2 className="w-4 h-4" />,
      content: <CsvTab />,
    },
    {
      id: "performance",
      group: "System",
      label: "Performance",
      desc: "Split View hardware profile presets and soft limits",
      icon: <Gauge className="w-4 h-4" />,
      content: <PerformanceTab />,
    },
    {
      id: "resources",
      group: "System",
      label: "Storage",
      desc: "Inspect and manage cached optional runtimes (Python, Mermaid, LaTeX)",
      icon: <HardDrive className="w-4 h-4" />,
      content: <ResourcesTab />,
    },
  ];

  return (
    <ModalWrapper
      isOpen={isOpen}
      onClose={onClose}
      title="Preferences"
      icon={<Sliders className="w-5 h-5" />}
      maxWidthClass="max-w-3xl"
      footer={
        <>
          <button
            type="button"
            onClick={() => void handleReset()}
            title="Restore all preferences across tabs to defaults (does not clear cached runtimes)"
            className="flex items-center gap-1.5 text-[var(--text-muted)] hover:text-[var(--status-warning-text)] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Reset All Settings</span>
            <span className="sm:hidden">Reset</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-sm border border-[var(--border-color)] bg-[var(--bg-control)] hover:bg-[var(--bg-tab-hover)] text-[var(--text-main)] font-medium transition-colors cursor-pointer"
          >
            Close
          </button>
        </>
      }
    >
      <ContinuousSectionModalLayout<SettingsCategory>
        sections={sections}
        activeDesktopId={activeCategory}
        onSelectDesktopId={setActiveCategory}
      />
    </ModalWrapper>
  );
};
