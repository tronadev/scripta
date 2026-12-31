import React, { useState, useRef, useEffect } from "react";
import {
  Check,
  ChevronDown,
  Copy,
  Download,
  FileCode,
  Image as ImageIcon,
  Link2,
  Scaling,
} from "lucide-react";
import type {
  VectorExportBackground,
  VectorExportScale,
} from "../../../core/types/file.types";
import { DropdownMenu } from "../../../shared/components/DropdownMenu";
import { sanitizeTabName } from "../../../core/utils/exportNaming";
import {
  VECTOR_EXPORT_SCALE_OPTIONS,
  getExportBgHintLabel,
} from "./vectorCanvasOptions";
import {
  copySvgAsPngToClipboard,
  copySvgDataUriToClipboard,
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
  /** Raster export scale multiplier (DIP: passed explicitly by caller). */
  exportScale?: VectorExportScale;
  /** Optional callback to update the global raster export scale from inside the Export menu. */
  onChangeExportScale?: (scale: VectorExportScale) => void;
  /** Export background mode (DIP: passed explicitly by caller). */
  exportBackground?: VectorExportBackground;
  /** Shows the "Copy Data URI" action (useful for standalone & embedded SVGs). */
  showDataUriCopy?: boolean;
  className?: string;
}

type CopyFeedback = "copied-svg" | "copied-png" | "copied-uri" | null;

export const VectorExportMenu: React.FC<VectorExportMenuProps> = ({
  svgContent,
  baseFileName = "diagram",
  isDarkSurface = false,
  exportScale = 2,
  onChangeExportScale,
  exportBackground = "auto",
  showDataUriCopy = false,
  className = "",
}) => {
  const [feedback, setFeedback] = useState<CopyFeedback>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const flashFeedback = (kind: Exclude<CopyFeedback, null>) => {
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
          exportBackground,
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
      exportBackground,
      isDarkSurface,
      "png",
    );
    const ok = await copySvgAsPngToClipboard(svgContent, {
      scale: exportScale,
      backgroundColor,
    });
    if (ok) flashFeedback("copied-png");
  };

  const handleCopyDataUri = async () => {
    if (!svgContent) return;
    const ok = await copySvgDataUriToClipboard(svgContent);
    if (ok) flashFeedback("copied-uri");
  };

  const triggerLabel =
    feedback === "copied-png"
      ? "PNG Copied"
      : feedback === "copied-svg"
        ? "SVG Copied"
        : feedback === "copied-uri"
          ? "URI Copied"
          : "Export";

  return (
    <DropdownMenu
      align="right"
      mobilePresentation="sheet"
      mobileTitle="Export Diagram"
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
      {showDataUriCopy && (
        <DropdownMenu.Item
          label="Copy Data URI"
          icon={<Link2 className="w-3.5 h-3.5 text-[var(--accent-blue)]" />}
          onSelect={() => void handleCopyDataUri()}
        />
      )}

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

      {onChangeExportScale && (
        <>
          <DropdownMenu.Separator />
          <DropdownMenu.Sub
            label={`Export Scale (${exportScale}x)`}
            icon={<Scaling className="w-3.5 h-3.5 text-[var(--accent)]" />}
            alignGutter
          >
            {VECTOR_EXPORT_SCALE_OPTIONS.map((opt) => (
              <DropdownMenu.Item
                key={opt.value}
                label={opt.label}
                checked={exportScale === opt.value}
                onSelect={() => onChangeExportScale(opt.value)}
              />
            ))}
          </DropdownMenu.Sub>
        </>
      )}

      <div className="px-3 py-1 mt-1 border-t border-[var(--border-subtle)] text-[0.625rem] text-[var(--text-muted)]">
        Raster bg:{" "}
        <span className="font-medium text-[var(--text-main)]">
          {getExportBgHintLabel(exportBackground, isDarkSurface)}
        </span>
        {exportBackground === "transparent" && " (JPG uses solid)"}
      </div>
    </DropdownMenu>
  );
};
