import type {
  SupportedLanguage,
  PreviewType,
  TabIconTheme,
} from "../types/file.types";

/**
 * Inlined Material Design Icon SVG path data (avoids keeping @mdi/js as a dependency
 * for just 17 file-type icons).
 */
const mdiCodeJson =
  "M5,3H7V5H5V10A2,2 0 0,1 3,12A2,2 0 0,1 5,14V19H7V21H5C3.93,20.73 3,20.1 3,19V15A2,2 0 0,0 1,13H0V11H1A2,2 0 0,0 3,9V5A2,2 0 0,1 5,3M19,3A2,2 0 0,1 21,5V9A2,2 0 0,0 23,11H24V13H23A2,2 0 0,0 21,15V19A2,2 0 0,1 19,21H17V19H19V14A2,2 0 0,1 21,12A2,2 0 0,1 19,10V5H17V3H19M12,15A1,1 0 0,1 13,16A1,1 0 0,1 12,17A1,1 0 0,1 11,16A1,1 0 0,1 12,15M8,15A1,1 0 0,1 9,16A1,1 0 0,1 8,17A1,1 0 0,1 7,16A1,1 0 0,1 8,15M16,15A1,1 0 0,1 17,16A1,1 0 0,1 16,17A1,1 0 0,1 15,16A1,1 0 0,1 16,15Z";
const mdiLanguageMarkdown =
  "M20.56 18H3.44C2.65 18 2 17.37 2 16.59V7.41C2 6.63 2.65 6 3.44 6H20.56C21.35 6 22 6.63 22 7.41V16.59C22 17.37 21.35 18 20.56 18M6.81 15.19V11.53L8.73 13.88L10.65 11.53V15.19H12.58V8.81H10.65L8.73 11.16L6.81 8.81H4.89V15.19H6.81M19.69 12H17.77V8.81H15.85V12H13.92L16.81 15.28L19.69 12Z";
const mdiLanguageJavascript =
  "M3,3H21V21H3V3M7.73,18.04C8.13,18.89 8.92,19.59 10.27,19.59C11.77,19.59 12.8,18.79 12.8,17.04V11.26H11.1V17C11.1,17.86 10.75,18.08 10.2,18.08C9.62,18.08 9.38,17.68 9.11,17.21L7.73,18.04M13.71,17.86C14.21,18.84 15.22,19.59 16.8,19.59C18.4,19.59 19.6,18.76 19.6,17.23C19.6,15.82 18.79,15.19 17.35,14.57L16.93,14.39C16.2,14.08 15.89,13.87 15.89,13.37C15.89,12.96 16.2,12.64 16.7,12.64C17.18,12.64 17.5,12.85 17.79,13.37L19.1,12.5C18.55,11.54 17.77,11.17 16.7,11.17C15.19,11.17 14.22,12.13 14.22,13.4C14.22,14.78 15.03,15.43 16.25,15.95L16.67,16.13C17.45,16.47 17.91,16.68 17.91,17.26C17.91,17.74 17.46,18.09 16.76,18.09C15.93,18.09 15.45,17.66 15.09,17.06L13.71,17.86Z";
const mdiLanguageTypescript =
  "M3,3H21V21H3V3M13.71,17.86C14.21,18.84 15.22,19.59 16.8,19.59C18.4,19.59 19.6,18.76 19.6,17.23C19.6,15.82 18.79,15.19 17.35,14.57L16.93,14.39C16.2,14.08 15.89,13.87 15.89,13.37C15.89,12.96 16.2,12.64 16.7,12.64C17.18,12.64 17.5,12.85 17.79,13.37L19.1,12.5C18.55,11.54 17.77,11.17 16.7,11.17C15.19,11.17 14.22,12.13 14.22,13.4C14.22,14.78 15.03,15.43 16.25,15.95L16.67,16.13C17.45,16.47 17.91,16.68 17.91,17.26C17.91,17.74 17.46,18.09 16.76,18.09C15.93,18.09 15.45,17.66 15.09,17.06L13.71,17.86M13,11.25H8V12.75H9.5V20H11.25V12.75H13V11.25Z";
const mdiLanguageHtml5 =
  "M12,17.56L16.07,16.43L16.62,10.33H9.38L9.2,8.3H16.8L17,6.31H7L7.56,12.32H14.45L14.22,14.9L12,15.5L9.78,14.9L9.64,13.24H7.64L7.93,16.43L12,17.56M4.07,3H19.93L18.5,19.2L12,21L5.5,19.2L4.07,3Z";
const mdiLanguageCss3 =
  "M5,3L4.35,6.34H17.94L17.5,8.5H3.92L3.26,11.83H16.85L16.09,15.64L10.61,17.45L5.86,15.64L6.19,14H2.85L2.06,18L9.91,21L18.96,18L20.16,11.97L20.4,10.76L21.94,3H5Z";
const mdiLanguagePython =
  "M19.14,7.5A2.86,2.86 0 0,1 22,10.36V14.14A2.86,2.86 0 0,1 19.14,17H12C12,17.39 12.32,17.96 12.71,17.96H17V19.64A2.86,2.86 0 0,1 14.14,22.5H9.86A2.86,2.86 0 0,1 7,19.64V15.89C7,14.31 8.28,13.04 9.86,13.04H15.11C16.69,13.04 17.96,11.76 17.96,10.18V7.5H19.14M14.86,19.29C14.46,19.29 14.14,19.59 14.14,20.18C14.14,20.77 14.46,20.89 14.86,20.89A0.71,0.71 0 0,0 15.57,20.18C15.57,19.59 15.25,19.29 14.86,19.29M4.86,17.5C3.28,17.5 2,16.22 2,14.64V10.86C2,9.28 3.28,8 4.86,8H12C12,7.61 11.68,7.04 11.29,7.04H7V5.36C7,3.78 8.28,2.5 9.86,2.5H14.14C15.72,2.5 17,3.78 17,5.36V9.11C17,10.69 15.72,11.96 14.14,11.96H8.89C7.31,11.96 6.04,13.24 6.04,14.82V17.5H4.86M9.14,5.71C9.54,5.71 9.86,5.41 9.86,4.82C9.86,4.23 9.54,4.11 9.14,4.11C8.75,4.11 8.43,4.23 8.43,4.82C8.43,5.41 8.75,5.71 9.14,5.71Z";
const mdiXml =
  "M12.89,3L14.85,3.4L11.11,21L9.15,20.6L12.89,3M19.59,12L16,8.41V5.58L22.42,12L16,18.41V15.58L19.59,12M1.58,12L8,5.58V8.41L4.41,12L8,15.58V18.41L1.58,12Z";
const mdiDatabase =
  "M12,3C7.58,3 4,4.79 4,7C4,9.21 7.58,11 12,11C16.42,11 20,9.21 20,7C20,4.79 16.42,3 12,3M4,9V12C4,14.21 7.58,16 12,16C16.42,16 20,14.21 20,12V9C20,11.21 16.42,13 12,13C7.58,13 4,11.21 4,9M4,14V17C4,19.21 7.58,21 12,21C16.42,21 20,19.21 20,17V14C20,16.21 16.42,18 12,18C7.58,18 4,16.21 4,14Z";
const mdiFileDocumentOutline =
  "M6,2A2,2 0 0,0 4,4V20A2,2 0 0,0 6,22H18A2,2 0 0,0 20,20V8L14,2H6M6,4H13V9H18V20H6V4M8,12V14H16V12H8M8,16V18H13V16H8Z";
const mdiFileImageOutline =
  "M14,2L20,8V20A2,2 0 0,1 18,22H6A2,2 0 0,1 4,20V4A2,2 0 0,1 6,2H14M18,20V9H13V4H6V20H18M17,13V19H7L12,14L14,16M10,10.5A1.5,1.5 0 0,1 8.5,12A1.5,1.5 0 0,1 7,10.5A1.5,1.5 0 0,1 8.5,9A1.5,1.5 0 0,1 10,10.5Z";
const mdiSvg =
  "M5.13,10.71H8.87L6.22,8.06C5.21,8.06 4.39,7.24 4.39,6.22A1.83,1.83 0 0,1 6.22,4.39C7.24,4.39 8.06,5.21 8.06,6.22L10.71,8.87V5.13C10,4.41 10,3.25 10.71,2.54C11.42,1.82 12.58,1.82 13.29,2.54C14,3.25 14,4.41 13.29,5.13V8.87L15.95,6.22C15.95,5.21 16.76,4.39 17.78,4.39C18.79,4.39 19.61,5.21 19.61,6.22C19.61,7.24 18.79,8.06 17.78,8.06L15.13,10.71H18.87C19.59,10 20.75,10 21.46,10.71C22.18,11.42 22.18,12.58 21.46,13.29C20.75,14 19.59,14 18.87,13.29H15.13L17.78,15.95C18.79,15.95 19.61,16.76 19.61,17.78A1.83,1.83 0 0,1 17.78,19.61C16.76,19.61 15.95,18.79 15.95,17.78L13.29,15.13V18.87C14,19.59 14,20.75 13.29,21.46C12.58,22.18 11.42,22.18 10.71,21.46C10,20.75 10,19.59 10.71,18.87V15.13L8.06,17.78C8.06,18.79 7.24,19.61 6.22,19.61C5.21,19.61 4.39,18.79 4.39,17.78C4.39,16.76 5.21,15.95 6.22,15.95L8.87,13.29H5.13C4.41,14 3.25,14 2.54,13.29C1.82,12.58 1.82,11.42 2.54,10.71C3.25,10 4.41,10 5.13,10.71Z";
const mdiGraphOutline =
  "M19.5 17C19.36 17 19.24 17 19.11 17.04L17.5 13.8C17.95 13.35 18.25 12.71 18.25 12C18.25 10.62 17.13 9.5 15.75 9.5C15.61 9.5 15.5 9.5 15.35 9.54L13.74 6.3C14.21 5.84 14.5 5.21 14.5 4.5C14.5 3.12 13.38 2 12 2S9.5 3.12 9.5 4.5C9.5 5.2 9.79 5.84 10.26 6.29L8.65 9.54C8.5 9.5 8.39 9.5 8.25 9.5C6.87 9.5 5.75 10.62 5.75 12C5.75 12.71 6.04 13.34 6.5 13.79L4.89 17.04C4.76 17 4.64 17 4.5 17C3.12 17 2 18.12 2 19.5C2 20.88 3.12 22 4.5 22S7 20.88 7 19.5C7 18.8 6.71 18.16 6.24 17.71L7.86 14.46C8 14.5 8.12 14.5 8.25 14.5C8.38 14.5 8.5 14.5 8.63 14.46L10.26 17.71C9.79 18.16 9.5 18.8 9.5 19.5C9.5 20.88 10.62 22 12 22S14.5 20.88 14.5 19.5C14.5 18.12 13.38 17 12 17C11.87 17 11.74 17 11.61 17.04L10 13.8C10.45 13.35 10.75 12.71 10.75 12C10.75 11.3 10.46 10.67 10 10.21L11.61 6.96C11.74 7 11.87 7 12 7C12.13 7 12.26 7 12.39 6.96L14 10.21C13.54 10.66 13.25 11.3 13.25 12C13.25 13.38 14.37 14.5 15.75 14.5C15.88 14.5 16 14.5 16.13 14.46L17.76 17.71C17.29 18.16 17 18.8 17 19.5C17 20.88 18.12 22 19.5 22S22 20.88 22 19.5C22 18.12 20.88 17 19.5 17M4.5 20.5C3.95 20.5 3.5 20.05 3.5 19.5S3.95 18.5 4.5 18.5 5.5 18.95 5.5 19.5 5.05 20.5 4.5 20.5M13 19.5C13 20.05 12.55 20.5 12 20.5S11 20.05 11 19.5 11.45 18.5 12 18.5 13 18.95 13 19.5M7.25 12C7.25 11.45 7.7 11 8.25 11S9.25 11.45 9.25 12 8.8 13 8.25 13 7.25 12.55 7.25 12M11 4.5C11 3.95 11.45 3.5 12 3.5S13 3.95 13 4.5 12.55 5.5 12 5.5 11 5.05 11 4.5M14.75 12C14.75 11.45 15.2 11 15.75 11S16.75 11.45 16.75 12 16.3 13 15.75 13 14.75 12.55 14.75 12M19.5 20.5C18.95 20.5 18.5 20.05 18.5 19.5S18.95 18.5 19.5 18.5 20.5 18.95 20.5 19.5 20.05 20.5 19.5 20.5Z";
const mdiCodeBraces =
  "M8,3A2,2 0 0,0 6,5V9A2,2 0 0,1 4,11H3V13H4A2,2 0 0,1 6,15V19A2,2 0 0,0 8,21H10V19H8V14A2,2 0 0,0 6,12A2,2 0 0,0 8,10V5H10V3M16,3A2,2 0 0,1 18,5V9A2,2 0 0,0 20,11H21V13H20A2,2 0 0,0 18,15V19A2,2 0 0,1 16,21H14V19H16V14A2,2 0 0,1 18,12A2,2 0 0,1 16,10V5H14V3H16Z";
const mdiCodeTags =
  "M14.6,16.6L19.2,12L14.6,7.4L16,6L22,12L16,18L14.6,16.6M9.4,16.6L4.8,12L9.4,7.4L8,6L2,12L8,18L9.4,16.6Z";
const mdiFileTableOutline =
  "M14,2H6A2,2 0 0,0 4,4V20A2,2 0 0,0 6,22H18A2,2 0 0,0 20,20V8L14,2M18,20H6V4H13V9H18V20M10,13H7V11H10V13M14,13H11V11H14V13M10,16H7V14H10V16M14,16H11V14H14V16M10,19H7V17H10V19M14,19H11V17H14V19Z";
const mdiLock =
  "M12,17A2,2 0 0,0 14,15C14,13.89 13.1,13 12,13A2,2 0 0,0 10,15A2,2 0 0,0 12,17M18,8A2,2 0 0,1 20,10V20A2,2 0 0,1 18,22H6A2,2 0 0,1 4,20V10C4,8.89 4.9,8 6,8H7V6A5,5 0 0,1 12,1A5,5 0 0,1 17,6V8H18M12,3A3,3 0 0,0 9,6V8H15V6A3,3 0 0,0 12,3Z";
const mdiSigma =
  "M18,6H8.83L14.83,12L8.83,18H18V20H6V18L12,12L6,6V4H18V6Z";

export interface FileIconConfig {
  path: string;
  color: string;
}

/**
 * Brand/Distinctive colors for recognized file formats and languages.
 * When a file is linked/saved, these vivid colors are applied.
 * When unlinked/unsaved (draft/scratchpad), the icon will render with neutral muted color.
 */
export const FILE_TYPE_COLORS: Record<string, string> = {
  json: "#f59e0b", // Amber
  csv: "#10b981", // Emerald / Spreadsheet green
  markdown: "#38bdf8", // Sky blue
  javascript: "#facc15", // JavaScript Yellow
  typescript: "#3b82f6", // TypeScript Blue
  html: "#ea580c", // HTML5 Orange
  css: "#06b6d4", // Cyan
  python: "#10b981", // Emerald / Python green
  svg: "#a855f7", // Purple
  xml: "#f97316", // Orange
  yaml: "#ec4899", // Pink
  sql: "#6366f1", // Indigo
  mermaid: "#0ea5e9", // Vivid Cyan
  latex: "#14b8a6", // Teal
  image: "#eab308", // Yellow
  plaintext: "#94a3b8", // Slate
  lock: "#f59e0b", // Amber/Gold for lock state
  default: "#94a3b8", // Muted Slate
};

export const PASTEL_FILE_TYPE_COLORS: Record<string, string> = {
  json: "#fbbf24",
  csv: "#6ee7b7",
  markdown: "#7dd3fc",
  javascript: "#fde047",
  typescript: "#93c5fd",
  html: "#fb923c",
  css: "#67e8f9",
  python: "#6ee7b7",
  svg: "#d8b4fe",
  xml: "#fdba74",
  yaml: "#f472b6",
  sql: "#a5b4fc",
  mermaid: "#38bdf8",
  latex: "#5eead4",
  image: "#fef08a",
  plaintext: "#cbd5e1",
  lock: "#fbbf24",
  default: "#cbd5e1",
};

export const LOCK_ICON_PATH = mdiLock;

/**
 * Resolve the Material Design Icon path and designated color for a file tab.
 */
export function getFileIconConfig(
  language?: SupportedLanguage,
  previewType?: PreviewType,
  fileName?: string,
  tabIconTheme: TabIconTheme = "vibrant",
): FileIconConfig {
  // If user chooses accent or monochrome preset, apply global color
  if (tabIconTheme === "accent") {
    const rawConfig = getRawFileIconConfig(
      language,
      previewType,
      fileName,
      "vibrant",
    );
    return { path: rawConfig.path, color: "var(--accent)" };
  }
  if (tabIconTheme === "monochrome") {
    const rawConfig = getRawFileIconConfig(
      language,
      previewType,
      fileName,
      "vibrant",
    );
    return { path: rawConfig.path, color: "var(--text-main)" };
  }

  return getRawFileIconConfig(language, previewType, fileName, tabIconTheme);
}

function getRawFileIconConfig(
  language?: SupportedLanguage,
  previewType?: PreviewType,
  fileName?: string,
  tabIconTheme: "vibrant" | "pastel" = "vibrant",
): FileIconConfig {
  const colors =
    tabIconTheme === "pastel" ? PASTEL_FILE_TYPE_COLORS : FILE_TYPE_COLORS;
  if (previewType === "image") {
    return {
      path: mdiFileImageOutline,
      color: colors.image,
    };
  }

  if (previewType === "svg" || language === "svg") {
    return {
      path: mdiSvg,
      color: colors.svg,
    };
  }

  if (language === "mermaid" || previewType === "mermaid") {
    return {
      path: mdiGraphOutline,
      color: colors.mermaid,
    };
  }

  if (language === "latex" || previewType === "latex") {
    return {
      path: mdiSigma,
      color: colors.latex,
    };
  }

  if (language === "markdown" || previewType === "markdown") {
    return {
      path: mdiLanguageMarkdown,
      color: colors.markdown,
    };
  }

  if (language === "json" || previewType === "json") {
    return {
      path: mdiCodeJson,
      color: colors.json,
    };
  }

  if (language === "javascript") {
    return {
      path: mdiLanguageJavascript,
      color: colors.javascript,
    };
  }

  if (language === "typescript") {
    return {
      path: mdiLanguageTypescript,
      color: colors.typescript,
    };
  }

  if (language === "html" || previewType === "html") {
    return {
      path: mdiLanguageHtml5,
      color: colors.html,
    };
  }

  if (language === "css" || previewType === "css") {
    return {
      path: mdiLanguageCss3,
      color: colors.css,
    };
  }

  if (language === "python") {
    return {
      path: mdiLanguagePython,
      color: colors.python,
    };
  }

  if (language === "xml") {
    return {
      path: mdiXml,
      color: colors.xml,
    };
  }

  if (language === "yaml") {
    return {
      path: mdiCodeBraces,
      color: colors.yaml,
    };
  }

  if (language === "sql") {
    return {
      path: mdiDatabase,
      color: colors.sql,
    };
  }

  if (language === "csv" || previewType === "csv") {
    return {
      path: mdiFileTableOutline,
      color: colors.csv,
    };
  }

  // Check by file extension if language was set to generic/other
  if (fileName) {
    const ext = fileName.split(".").pop()?.toLowerCase();
    switch (ext) {
      case "json":
        return { path: mdiCodeJson, color: colors.json };
      case "csv":
      case "tsv":
        return { path: mdiFileTableOutline, color: colors.csv };
      case "md":
      case "markdown":
        return { path: mdiLanguageMarkdown, color: colors.markdown };
      case "js":
      case "mjs":
      case "cjs":
        return { path: mdiLanguageJavascript, color: colors.javascript };
      case "ts":
      case "tsx":
        return { path: mdiLanguageTypescript, color: colors.typescript };
      case "html":
      case "htm":
        return { path: mdiLanguageHtml5, color: colors.html };
      case "css":
      case "scss":
      case "less":
        return { path: mdiLanguageCss3, color: colors.css };
      case "py":
        return { path: mdiLanguagePython, color: colors.python };
      case "sql":
        return { path: mdiDatabase, color: colors.sql };
      case "svg":
        return { path: mdiSvg, color: colors.svg };
      case "xml":
        return { path: mdiXml, color: colors.xml };
      case "yaml":
      case "yml":
        return { path: mdiCodeBraces, color: colors.yaml };
      case "tex":
      case "latex":
      case "ltx":
      case "bib":
        return { path: mdiSigma, color: colors.latex };
      default:
        break;
    }
  }

  if (language === "other") {
    return {
      path: mdiCodeTags,
      color: colors.default,
    };
  }

  return {
    path: mdiFileDocumentOutline,
    color: colors.plaintext,
  };
}
