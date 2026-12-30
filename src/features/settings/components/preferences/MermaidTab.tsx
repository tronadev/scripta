import React, { useEffect, useState, useRef } from "react";
import {
  Moon,
  Sun,
  Laptop,
  Palette,
  Eye,
  RefreshCw,
  PenTool,
  Spline,
  Image as ImageIcon,
} from "lucide-react";
import { useSettingsStore } from "../../store/settingsStore";
import type {
  MermaidExportBackground,
  MermaidExportScale,
  MermaidFlowchartCurve,
  MermaidLook,
  MermaidTheme,
} from "../../../../core/types/file.types";
import {
  SettingSelect,
  type SettingSelectOption,
} from "../../../../shared/components/SettingSelect";
import {
  MERMAID_CURVE_OPTIONS,
  MERMAID_EXPORT_BG_OPTIONS,
  MERMAID_EXPORT_SCALE_OPTIONS,
  MERMAID_LOOK_OPTIONS,
  MERMAID_THEME_OPTIONS,
  renderMermaidDiagram,
} from "../../../preview/services/mermaidRenderService";
import { useMermaidRenderSettings } from "../../../preview/hooks/useMermaidRenderSettings";

const SAMPLE_MERMAID = `graph LR
  Client[💻 App UI] -->|Query| API[⚡ Backend]
  API --> DB[(🗄️ Database)]
  API -.-> Cache([Redis])
`;

const THEME_ICONS: Record<MermaidTheme, React.ReactNode> = {
  auto: <Laptop className="w-3.5 h-3.5" />,
  dark: <Moon className="w-3.5 h-3.5" />,
  default: <Sun className="w-3.5 h-3.5" />,
  forest: <Palette className="w-3.5 h-3.5 text-[var(--accent)]" />,
  neutral: <Eye className="w-3.5 h-3.5 text-[var(--text-muted)]" />,
};

const mermaidThemeOptions: SettingSelectOption<MermaidTheme>[] =
  MERMAID_THEME_OPTIONS.map((opt) => ({
    ...opt,
    icon: THEME_ICONS[opt.value],
  }));

const mermaidLookOptions: SettingSelectOption<MermaidLook>[] =
  MERMAID_LOOK_OPTIONS.map((opt) => ({
    ...opt,
    icon: <PenTool className="w-3.5 h-3.5 text-[var(--accent-purple)]" />,
  }));

const mermaidCurveOptions: SettingSelectOption<MermaidFlowchartCurve>[] =
  MERMAID_CURVE_OPTIONS.map((opt) => ({
    ...opt,
    icon: <Spline className="w-3.5 h-3.5 text-[var(--accent-blue)]" />,
  }));

const exportScaleOptions: SettingSelectOption<`${MermaidExportScale}`>[] =
  MERMAID_EXPORT_SCALE_OPTIONS.map((opt) => ({
    value: String(opt.value) as `${MermaidExportScale}`,
    label: opt.label,
    icon: <ImageIcon className="w-3.5 h-3.5 text-[var(--accent)]" />,
  }));

const exportBgOptions: SettingSelectOption<MermaidExportBackground>[] =
  MERMAID_EXPORT_BG_OPTIONS.map((opt) => ({
    ...opt,
    icon: <Palette className="w-3.5 h-3.5 text-[var(--text-muted)]" />,
  }));

export const MermaidTab: React.FC = () => {
  const settings = useSettingsStore((s) => s.settings);
  const updateSettings = useSettingsStore((s) => s.updateSettings);

  const {
    mermaidTheme,
    mermaidLook,
    mermaidFlowchartCurve,
    effectiveAppTheme,
    renderOptions,
    optionsSignature,
  } = useMermaidRenderSettings();

  const currentExportScale = String(
    settings.mermaidExportScale ?? 2,
  ) as `${MermaidExportScale}`;
  const currentExportBg: MermaidExportBackground =
    settings.mermaidExportBackground ?? "auto";

  const [previewSvg, setPreviewSvg] = useState<string>("");
  const [renderError, setRenderError] = useState<string | null>(null);
  const renderSeqRef = useRef<number>(0);

  useEffect(() => {
    let isCancelled = false;
    const currentSeq = ++renderSeqRef.current;

    async function renderSampleDiagram() {
      setRenderError(null);
      try {
        const { svg } = await renderMermaidDiagram(
          SAMPLE_MERMAID,
          renderOptions,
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
  }, [renderOptions, effectiveAppTheme, optionsSignature]);

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="space-y-2.5">
        <h3 className="text-xs font-semibold text-[var(--text-highlight)] uppercase tracking-wider mb-1.5">
          Mermaid Diagram Theme
        </h3>

        <SettingSelect<MermaidTheme>
          label="Diagram Theme"
          description="Color theme for standalone and embedded diagrams."
          value={mermaidTheme}
          options={mermaidThemeOptions}
          triggerClassName="min-w-[10rem]"
          onChange={(nextTheme: MermaidTheme) =>
            updateSettings({ mermaidTheme: nextTheme })
          }
        />

        <SettingSelect<MermaidLook>
          label="Diagram Look"
          description="Visual rendering style (Mermaid v12 classic, hand-drawn sketch, or neo)."
          value={mermaidLook}
          options={mermaidLookOptions}
          triggerClassName="min-w-[10rem]"
          onChange={(nextLook: MermaidLook) =>
            updateSettings({ mermaidLook: nextLook })
          }
        />

        <SettingSelect<MermaidFlowchartCurve>
          label="Flowchart Curve"
          description="Edge connector interpolation style for flowcharts."
          value={mermaidFlowchartCurve}
          options={mermaidCurveOptions}
          triggerClassName="min-w-[10rem]"
          onChange={(nextCurve: MermaidFlowchartCurve) =>
            updateSettings({ mermaidFlowchartCurve: nextCurve })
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

      <div className="space-y-2.5 pt-2 border-t border-[var(--border-subtle)]">
        <h3 className="text-xs font-semibold text-[var(--text-highlight)] uppercase tracking-wider mb-1.5">
          Export Defaults
        </h3>

        <SettingSelect<`${MermaidExportScale}`>
          label="Raster Resolution"
          description="Pixel density multiplier used for PNG, JPG, WEBP export and Copy PNG."
          value={currentExportScale}
          options={exportScaleOptions}
          triggerClassName="min-w-[10rem]"
          onChange={(val) =>
            updateSettings({
              mermaidExportScale: Number(val) as MermaidExportScale,
            })
          }
        />

        <SettingSelect<MermaidExportBackground>
          label="Export Background"
          description="Background fill applied when exporting or copying Mermaid raster images."
          value={currentExportBg}
          options={exportBgOptions}
          triggerClassName="min-w-[11rem]"
          onChange={(mermaidExportBackground) =>
            updateSettings({ mermaidExportBackground })
          }
        />
      </div>
    </div>
  );
};
