import React, { useEffect, useState, useRef } from "react";
import { Moon, Sun, Laptop, Palette, Eye, RefreshCw } from "lucide-react";
import { useSettingsStore } from "../../store/settingsStore";
import type { MermaidTheme } from "../../../../core/types/file.types";
import {
  SettingSelect,
  type SettingSelectOption,
} from "../../../../shared/components/SettingSelect";
import { renderMermaidDiagram } from "../../../preview/services/mermaidExportService";
import { useSystemPrefersDark } from "../../../preview/hooks/useSystemPrefersDark";

const SAMPLE_MERMAID = `graph LR
  Client[💻 App UI] -->|Query| API[⚡ Backend]
  API --> DB[(🗄️ Database)]
  API -.-> Cache([Redis])
`;

const mermaidThemeOptions: SettingSelectOption<MermaidTheme>[] = [
  {
    value: "auto",
    label: "Auto",
    icon: <Laptop className="w-3.5 h-3.5" />,
  },
  {
    value: "dark",
    label: "Dark",
    icon: <Moon className="w-3.5 h-3.5" />,
  },
  {
    value: "default",
    label: "Default (Light)",
    icon: <Sun className="w-3.5 h-3.5" />,
  },
  {
    value: "forest",
    label: "Forest",
    icon: <Palette className="w-3.5 h-3.5 text-[var(--accent)]" />,
  },
  {
    value: "neutral",
    label: "Neutral",
    icon: <Eye className="w-3.5 h-3.5 text-[var(--text-muted)]" />,
  },
];

export const MermaidTab: React.FC = () => {
  const settings = useSettingsStore((s) => s.settings);
  const updateSettings = useSettingsStore((s) => s.updateSettings);
  const appTheme = settings.theme;
  const currentMermaidTheme = settings.mermaidTheme || "auto";

  const [previewSvg, setPreviewSvg] = useState<string>("");
  const [renderError, setRenderError] = useState<string | null>(null);
  const renderSeqRef = useRef<number>(0);

  const systemPrefersDark = useSystemPrefersDark();
  const effectiveAppTheme =
    appTheme === "system" ? (systemPrefersDark ? "dark" : "light") : appTheme;

  useEffect(() => {
    let isCancelled = false;
    const currentSeq = ++renderSeqRef.current;

    async function renderSampleDiagram() {
      setRenderError(null);
      try {
        const { svg } = await renderMermaidDiagram(
          SAMPLE_MERMAID,
          currentMermaidTheme,
          effectiveAppTheme,
          `mermaid-pref-preview-${currentSeq}`,
        );
        if (!isCancelled && currentSeq === renderSeqRef.current) {
          setPreviewSvg(svg);
        }
      } catch (err: unknown) {
        if (!isCancelled && currentSeq === renderSeqRef.current) {
          setRenderError(
            err instanceof Error ? err.message : "Failed to render preview",
          );
        }
      }
    }

    void renderSampleDiagram();

    return () => {
      isCancelled = true;
    };
  }, [currentMermaidTheme, effectiveAppTheme]);

  return (
    <div className="space-y-4 animate-fade-in">
      <div>
        <h3 className="text-xs font-semibold text-[var(--text-highlight)] uppercase tracking-wider mb-1.5">
          Mermaid Diagram Theme
        </h3>

        <SettingSelect<MermaidTheme>
          label="Diagram Theme"
          description="Color theme for standalone and embedded diagrams."
          value={currentMermaidTheme}
          options={mermaidThemeOptions}
          triggerClassName="min-w-[10rem]"
          onChange={(mermaidTheme: MermaidTheme) =>
            updateSettings({ mermaidTheme })
          }
        />

        {/* Live Preview Box */}
        <div className="mt-3 p-4 rounded-md border border-[var(--border-color)] bg-[var(--bg-editor)] flex items-center justify-center min-h-[160px] overflow-hidden transition-colors shadow-inner">
          {renderError ? (
            <div
              className="text-xs p-2 text-center"
              style={{ color: "var(--status-danger-text)" }}
            >
              {renderError}
            </div>
          ) : previewSvg ? (
            <div
              className="w-full flex justify-center [&>svg]:max-h-[160px] [&>svg]:w-auto"
              dangerouslySetInnerHTML={{ __html: previewSvg }}
            />
          ) : (
            <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
              <RefreshCw className="w-4 h-4 animate-spin text-[var(--accent)]" />
              <span>Rendering preview...</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
