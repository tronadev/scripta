import React, { useEffect, useState, useRef } from "react";
import { Moon, Sun, Laptop, Palette, Eye, RefreshCw } from "lucide-react";
import { useSettingsStore } from "../../store/settingsStore";
import type { MermaidTheme } from "../../../../core/types/file.types";
import {
  CardPicker,
  type CardPickerOption,
} from "../../../../shared/components/CardPicker";
import { renderMermaidDiagram } from "../../../preview/services/mermaidExportService";
import { useSystemPrefersDark } from "../../../preview/hooks/useSystemPrefersDark";

const SAMPLE_MERMAID = `graph LR
  Client[💻 App UI] -->|Query| API[⚡ Backend]
  API --> DB[(🗄️ Database)]
  API -.-> Cache([Redis])
`;

const mermaidThemeOptions: CardPickerOption<MermaidTheme>[] = [
  {
    id: "auto",
    label: "Auto",
    description: "Match active app theme",
    icon: <Laptop className="w-3.5 h-3.5" />,
  },
  {
    id: "dark",
    label: "Dark",
    description: "Deep sleek contrast",
    icon: <Moon className="w-3.5 h-3.5" />,
  },
  {
    id: "default",
    label: "Default (Light)",
    description: "Classic light background",
    icon: <Sun className="w-3.5 h-3.5" />,
  },
  {
    id: "forest",
    label: "Forest",
    description: "Calm green hues",
    icon: <Palette className="w-3.5 h-3.5" />,
  },
  {
    id: "neutral",
    label: "Neutral",
    description: "Minimal monochrome lines",
    icon: <Eye className="w-3.5 h-3.5" />,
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
        <p className="text-xs text-[var(--text-muted)] mb-3">
          Choose the rendering color theme for standalone and embedded Mermaid
          flowcharts and diagrams.
        </p>

        <CardPicker
          options={mermaidThemeOptions}
          selectedId={currentMermaidTheme}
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
