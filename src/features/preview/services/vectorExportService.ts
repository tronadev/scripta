import type {
  MermaidExportBackground,
  MermaidExportScale,
} from "../../../core/types/file.types";
import {
  TIMESTAMP_MS,
  resolveExportFileName,
  triggerFileDownload,
} from "../../../core/utils/exportNaming";
import { printLiveElement } from "../../../core/utils/printUtils";

export type ExportImageFormat = "svg" | "png" | "jpeg" | "webp";
export type RasterImageFormat = Exclude<ExportImageFormat, "svg">;

export interface RasterExportOptions {
  backgroundColor?: string;
  scale?: MermaidExportScale | number;
}

const DARK_EXPORT_BG = "#0f172a";
const LIGHT_EXPORT_BG = "#ffffff";
const DEFAULT_SANS_FONT =
  '"Inter Variable", Inter, system-ui, -apple-system, sans-serif';
const DEFAULT_MONO_FONT =
  '"Fira Code Variable", "Fira Code", ui-monospace, monospace';

/**
 * Resolves the canvas background color for raster exports and Copy PNG.
 * JPEG never supports transparency so it falls back to the surface color.
 */
export function resolveExportBackgroundColor(
  mode: MermaidExportBackground = "auto",
  isDarkSurface = false,
  format: RasterImageFormat = "png",
): string | undefined {
  if (mode === "light") return LIGHT_EXPORT_BG;
  if (mode === "dark") return DARK_EXPORT_BG;
  if (mode === "transparent") {
    return format === "jpeg"
      ? isDarkSurface
        ? DARK_EXPORT_BG
        : LIGHT_EXPORT_BG
      : undefined;
  }
  // mode === "auto"
  return isDarkSurface ? DARK_EXPORT_BG : LIGHT_EXPORT_BG;
}

function readComputedCssVar(name: string, fallback: string): string {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return fallback;
  }
  try {
    const value = window
      .getComputedStyle(document.documentElement)
      .getPropertyValue(name)
      .trim();
    return value || fallback;
  } catch {
    return fallback;
  }
}

/**
 * Prepares and sanitizes SVG content for standalone export and Canvas rasterization:
 * - Strips external CSS `@import` and `<link>` tags that taint the canvas.
 * - Resolves CSS variables (`var(--font-sans)`, `var(--font-mono)`) so fonts survive
 *   outside the host document.
 */
export function sanitizeSvgForExport(svgContent: string): string {
  let clean = svgContent.replace(
    /@import\s+(?:url\()?['"][^'"]+['"](?:\))?[^;]*;/gi,
    "",
  );
  clean = clean.replace(/<link[\s\S]*?>/gi, "");

  if (clean.includes("var(--font-sans)")) {
    const sans = readComputedCssVar("--font-sans", DEFAULT_SANS_FONT);
    clean = clean.replaceAll("var(--font-sans)", sans);
  }
  if (clean.includes("var(--font-mono)")) {
    const mono = readComputedCssVar("--font-mono", DEFAULT_MONO_FONT);
    clean = clean.replaceAll("var(--font-mono)", mono);
  }

  return clean;
}

/**
 * Encodes an SVG string into a UTF-8 safe base64 Data URL without deprecated `unescape()`.
 */
export function svgToBase64DataUrl(svgContent: string): string {
  const bytes = new TextEncoder().encode(svgContent);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return `data:image/svg+xml;base64,${btoa(binary)}`;
}

/**
 * Downloads raw SVG markup as a `.svg` file named `{TAB_NAME}_svg_{TIMESTAMP_MS}.svg`.
 */
export function exportSvgToFile(
  svgContent: string,
  tabOrFileName = "diagram",
): void {
  const baseName = tabOrFileName.endsWith(".svg")
    ? tabOrFileName.slice(0, -4)
    : tabOrFileName;
  const nameTemplate = baseName.includes(TIMESTAMP_MS)
    ? baseName
    : `${baseName}_svg_${TIMESTAMP_MS}`;
  const fileName = resolveExportFileName(nameTemplate, "svg");

  const sanitized = sanitizeSvgForExport(svgContent);
  const blob = new Blob([sanitized], { type: "image/svg+xml;charset=utf-8" });
  triggerFileDownload(blob, fileName);
}

/**
 * Renders SVG markup onto an offscreen canvas and returns the encoded raster Blob.
 */
export async function renderSvgToRasterBlob(
  svgContent: string,
  format: RasterImageFormat,
  options?: RasterExportOptions,
): Promise<Blob> {
  const scale = options?.scale ?? 2;
  const mimeType =
    format === "jpeg"
      ? "image/jpeg"
      : format === "webp"
        ? "image/webp"
        : "image/png";

  const sanitizedSvg = sanitizeSvgForExport(svgContent);

  const parser = new DOMParser();
  const svgDoc = parser.parseFromString(sanitizedSvg, "image/svg+xml");
  const svgEl = svgDoc.documentElement;

  let width = parseFloat(svgEl.getAttribute("width") || "0");
  let height = parseFloat(svgEl.getAttribute("height") || "0");

  if (!width || !height) {
    const viewBox = svgEl.getAttribute("viewBox");
    if (viewBox) {
      const parts = viewBox.trim().split(/[\s,]+/).map(Number);
      if (parts.length === 4 && parts[2] > 0 && parts[3] > 0) {
        width = parts[2];
        height = parts[3];
      }
    }
  }

  if (!width || !height) {
    width = 800;
    height = 600;
  }

  svgEl.setAttribute("width", width.toString());
  svgEl.setAttribute("height", height.toString());
  const serializedSvg = new XMLSerializer().serializeToString(svgEl);

  return new Promise((resolve, reject) => {
    const img = new Image();
    const encodedSvg = svgToBase64DataUrl(serializedSvg);

    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(width * scale));
        canvas.height = Math.max(1, Math.round(height * scale));
        const ctx = canvas.getContext("2d");

        if (!ctx) {
          reject(new Error("Canvas 2D context not available"));
          return;
        }

        if (format === "jpeg" || options?.backgroundColor) {
          ctx.fillStyle = options?.backgroundColor || LIGHT_EXPORT_BG;
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }

        ctx.scale(scale, scale);
        ctx.drawImage(img, 0, 0, width, height);

        canvas.toBlob(
          (blob) => {
            if (!blob) {
              reject(new Error("Failed to create raster blob"));
              return;
            }
            resolve(blob);
          },
          mimeType,
          0.95,
        );
      } catch (err) {
        reject(err);
      }
    };

    img.onerror = (err) => {
      reject(err);
    };

    img.src = encodedSvg;
  });
}

/**
 * Converts SVG markup to raster formats (PNG, JPEG, WEBP) and triggers a file download.
 */
export async function exportSvgToRaster(
  svgContent: string,
  format: RasterImageFormat,
  tabOrFileName = "diagram",
  options?: RasterExportOptions,
): Promise<void> {
  const extension = format === "jpeg" ? "jpg" : format;
  const baseName = tabOrFileName.replace(
    new RegExp(`\\.${extension}$|\\.png$|\\.jpg$|\\.jpeg$|\\.webp$`, "i"),
    "",
  );
  const nameTemplate = baseName.includes(TIMESTAMP_MS)
    ? baseName
    : `${baseName}_svg_${TIMESTAMP_MS}`;
  const targetName = resolveExportFileName(nameTemplate, extension);

  const blob = await renderSvgToRasterBlob(svgContent, format, options);
  triggerFileDownload(blob, targetName);
}

/**
 * Copies sanitized SVG markup as plain text to the clipboard.
 */
export async function copySvgToClipboard(svgContent: string): Promise<boolean> {
  if (!svgContent || !navigator.clipboard?.writeText) return false;
  try {
    await navigator.clipboard.writeText(svgContent);
    return true;
  } catch {
    return false;
  }
}

/**
 * Copies an SVG rendered as a PNG image directly to the clipboard
 * (supported in Chromium, Safari, and modern Firefox).
 */
export async function copySvgAsPngToClipboard(
  svgContent: string,
  options?: RasterExportOptions,
): Promise<boolean> {
  if (
    !svgContent ||
    typeof ClipboardItem === "undefined" ||
    !navigator.clipboard?.write
  ) {
    return false;
  }
  try {
    const blob = await renderSvgToRasterBlob(svgContent, "png", options);
    await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
    return true;
  } catch {
    return false;
  }
}

/**
 * Prints raw SVG markup cleanly without interactive pan/zoom CSS transforms.
 */
export function printCleanSvg(svgContent: string): void {
  if (!svgContent || typeof document === "undefined") return;
  const wrapper = document.createElement("div");
  wrapper.style.display = "flex";
  wrapper.style.alignItems = "center";
  wrapper.style.justifyContent = "center";
  wrapper.style.width = "100%";
  wrapper.innerHTML = svgContent;

  const svgEl = wrapper.querySelector("svg");
  if (svgEl) {
    svgEl.style.maxWidth = "100%";
    svgEl.style.height = "auto";
    svgEl.style.transform = "none";
  }

  printLiveElement(wrapper);
}
