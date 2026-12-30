import React, { useState, useRef, useEffect } from "react";
import {
  Check,
  ChevronDown,
  Copy,
  Download,
  FileCode,
  Image as ImageIcon,
} from "lucide-react";
import type { MermaidExportBackground } from "../../../core/types/file.types";
import { DropdownMenu } from "../../../shared/components/DropdownMenu";
import { useSettingsStore } from "../../settings/store/settingsStore";
import { sanitizeTabName } from "../../../core/utils/exportNaming";
import {
  copySvgAsPngToClipboard,
  copySvgToClipboard,
  exportSvgToFile,
  exportSvgToRaster,
  resolveExportBackgroundColor,
  type ExportImageFormat,
} from "../services/vectorExportService";

interface VectorExportMenuProps {
  svgContent: string;
  baseFileName?: string;
  /** True when the rendered vector uses light foreground ink on a dark surface (e.g. Mermaid dark theme). */
  isDarkSurface?: boolean;
  /** Optional default background override when caller is not Mermaid (e.g. "transparent" for standalone SVG). */
  defaultBackgroundOverride?: MermaidExportBackground;
  className?: string;
}

export const VectorExportMenu: React.FC<VectorExportMenuProps> = ({
  svgContent,
  baseFileName = "diagram",
  isDarkSurface = false,
  defaultBackgroundOverride,
  className = "",
}) => {
  const [feedback, setFeedback] = useState<"copied-svg" | "copied-png" | null>(
    null,
  );
  const timerRef = useRef<number | null>(null);

  const exportScale =
    useSettingsStore((s) => s.settings.mermaidExportScale) ?? 2;
  const configuredBg = useSettingsStore(
    (s) => s.settings.mermaidExportBackground,
  );
  const effectiveBgMode: MermaidExportBackground =
    defaultBackgroundOverride ?? configuredBg ?? "auto";

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const flashFeedback = (kind: "copied-svg" | "copied-png") => {
    setFeedback(kind);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      setFeedback(null);
      timerRef.current = null;
    }, 1800);
  };

  const tabName = sanitizeTabName(baseFileName);

  const handleExport = async (format: ExportImageFormat) => {
    if (!svgContent) return;
    try {
      if (format === "svg") {
        exportSvgToFile(svgContent, tabName);
      } else {
        const backgroundColor = resolveExportBackgroundColor(
          effectiveBgMode,
          isDarkSurface,
          format,
        );
        await exportSvgToRaster(svgContent, format, tabName, {
          scale: exportScale,
          backgroundColor,
        });
      }
    } catch (err) {
      console.error("Failed to export vector graphic", err);
    }
  };

  const handleCopySvg = async () => {
    if (!svgContent) return;
    const ok = await copySvgToClipboard(svgContent);
    if (ok) flashFeedback("copied-svg");
  };

  const handleCopyPng = async () => {
    if (!svgContent) return;
    const backgroundColor = resolveExportBackgroundColor(
      effectiveBgMode,
      isDarkSurface,
      "png",
    );
    const ok = await copySvgAsPngToClipboard(svgContent, {
      scale: exportScale,
      backgroundColor,
    });
    if (ok) flashFeedback("copied-png");
  };

  const triggerLabel =
    feedback === "copied-png"
      ? "PNG Copied"
      : feedback === "copied-svg"
        ? "SVG Copied"
        : "Export";

  return (
    <DropdownMenu
      align="right"
      className={`min-w-[190px] ${className}`}
      trigger={
        <button
          type="button"
          className="flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-2 py-0.5 rounded bg-[var(--bg-surface)] hover:bg-[var(--bg-tab-hover)] border border-[var(--border-color)] text-[0.6875rem] text-[var(--text-main)] hover:text-[var(--text-highlight)] transition-colors cursor-pointer"
          title="Copy or Export (SVG / PNG / JPG / WEBP)"
        >
          {feedback ? (
            <Check className="w-3.5 h-3.5 text-[var(--accent)]" />
          ) : (
            <Download className="w-3.5 h-3.5 text-[var(--accent)]" />
          )}
          <span
            className={`hidden sm:inline font-semibold ${
              feedback ? "text-[var(--accent)]" : ""
            }`}
          >
            {triggerLabel}
          </span>
          <ChevronDown className="w-3 h-3 text-[var(--text-muted)]" />
        </button>
      }
    >
      <div className="px-3 py-1 text-[0.625rem] font-bold uppercase tracking-wider text-[var(--text-muted)] border-b border-[var(--border-subtle)] mb-1">
        Copy to Clipboard
      </div>

      <DropdownMenu.Item
        label="Copy PNG Image"
        icon={<ImageIcon className="w-3.5 h-3.5 text-[var(--accent)]" />}
        shortcut={`${exportScale}x`}
        onSelect={() => void handleCopyPng()}
      />
      <DropdownMenu.Item
        label="Copy SVG Code"
        icon={<Copy className="w-3.5 h-3.5 text-[var(--text-muted)]" />}
        onSelect={() => void handleCopySvg()}
      />

      <DropdownMenu.Separator />

      <div className="px-3 py-1 text-[0.625rem] font-bold uppercase tracking-wider text-[var(--text-muted)] border-b border-[var(--border-subtle)] mb-1">
        Export Format
      </div>

      <DropdownMenu.Item
        label="SVG Vector"
        icon={<FileCode className="w-3.5 h-3.5 text-[var(--accent-purple)]" />}
        shortcut=".svg"
        onSelect={() => void handleExport("svg")}
      />
      <DropdownMenu.Item
        label="PNG Image"
        icon={<ImageIcon className="w-3.5 h-3.5 text-[var(--accent)]" />}
        shortcut=".png"
        onSelect={() => void handleExport("png")}
      />
      <DropdownMenu.Item
        label="JPG Image"
        icon={<ImageIcon className="w-3.5 h-3.5 text-[var(--accent-blue)]" />}
        shortcut=".jpg"
        onSelect={() => void handleExport("jpeg")}
      />
      <DropdownMenu.Item
        label="WEBP Modern"
        icon={<ImageIcon className="w-3.5 h-3.5 text-[var(--accent-yellow)]" />}
        shortcut=".webp"
        onSelect={() => void handleExport("webp")}
      />
    </DropdownMenu>
  );
};
