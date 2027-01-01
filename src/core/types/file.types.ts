export type SupportedLanguage =
  | "plaintext"
  | "markdown"
  | "javascript"
  | "typescript"
  | "html"
  | "css"
  | "json"
  | "csv"
  | "python"
  | "svg"
  | "xml"
  | "yaml"
  | "sql"
  | "mermaid"
  | "latex"
  | "other";

export type PreviewType =
  | "markdown"
  | "mermaid"
  | "svg"
  | "image"
  | "html"
  | "console"
  | "text"
  | "json"
  | "css"
  | "csv"
  | "latex"
  | "none";

export type PreviewMode = "auto" | "split" | "editor-only" | "preview-only";

export interface CursorPosition {
  line: number;
  col: number;
  selectedChars: number;
  linesCount?: number;
  charsCount?: number;
}

export type SupportedEncoding =
  | "UTF-8"
  | "UTF-8-BOM"
  | "UTF-16 LE BOM"
  | "UTF-16 BE BOM"
  | "ANSI"
  | "windows-1258"
  | "Shift_JIS"
  | "GBK"
  | "ISO-8859-1";

export type TabGroupColor =
  | "emerald"
  | "blue"
  | "purple"
  | "amber"
  | "rose"
  | "slate";

export interface TabGroup {
  id: string;
  name: string;
  color: TabGroupColor;
  collapsed?: boolean;
}

export interface FileTab {
  id: string;
  name: string;
  content: string;
  savedContent: string;
  language: SupportedLanguage;
  fileHandle?: FileSystemFileHandle;
  cursorPos?: CursorPosition;
  isModified: boolean;
  encoding: SupportedEncoding;
  savedEncoding?: SupportedEncoding;
  lineEnding: "LF" | "CRLF";
  lastSavedAt?: number;
  fileLastModified?: number; // Timestamp sửa đổi cuối trên ổ cứng để so sánh
  previewType?: PreviewType;
  imageDataUrl?: string; // Nếu mở file ảnh
  isPinned?: boolean; // Tab được ghim
  isLocked?: boolean; // Tab bị khóa (read-only)
  bookmarks?: number[]; // Danh sách các dòng được đánh dấu (1-based)
  groupId?: string; // ID nhóm tab (nếu thuộc một nhóm)
}

export type ThemeMode = "dark" | "light" | "system";

export type MermaidTheme = "auto" | "dark" | "default" | "forest" | "neutral";

export type MermaidLook = "classic" | "handDrawn" | "neo";

export type MermaidFlowchartCurve =
  | "basis"
  | "linear"
  | "stepBefore"
  | "monotoneX"
  | "rounded";

export type VectorExportScale = 1 | 2 | 3 | 4;

export type VectorExportBackground = "auto" | "transparent" | "light" | "dark";

export type MermaidExportScale = VectorExportScale;

export type MermaidExportBackground = VectorExportBackground;

export type TabBarPosition = "top" | "left" | "right";

export type TabIconTheme = "vibrant" | "accent" | "monochrome" | "pastel";

export type JsonTheme = "default" | "onedark" | "dracula" | "monokai" | "nord";

export type JsonIndentOption = 2 | 4 | "tab";

export type JsonExpandDepth = 0 | 1 | 2 | -1;

export type JsonDefaultView = "tree" | "auto-table";

export interface JsonExtensionOptions {
  /** Highlight JSON syntax errors inline with underline and hover tooltip (default true). */
  syntaxDiagnostics?: boolean;
  /** Show active-cursor JSONPath tooltip above the caret (default true). */
  pathTooltip?: boolean;
}

export type PreviewPerformancePreset =
  | "eco"
  | "balanced"
  | "performance"
  | "unlimited";

export type AutocompleteMode = "smart" | "manual" | "off";

export type MarkdownScrollSyncMode =
  | "bidirectional"
  | "editor-to-preview"
  | "off";

export type MarkdownReadingWidth = "readable" | "full";

export type FindReplaceMode = "compact" | "dialog";

export const TABLE_PAGE_SIZE_OPTIONS = [25, 50, 100, 250, -1] as const;
export type TablePageSize = (typeof TABLE_PAGE_SIZE_OPTIONS)[number];

export interface CsvHighlightOptions {
  /** Cycle semantic rainbow colors across columns (default true). */
  rainbowColors?: boolean;
  /** Show active-cursor column name tooltip on data rows (default true). */
  columnTooltip?: boolean;
}

export interface MarkdownExtensionOptions {
  /** Apply hanging indent to wrapped list lines (requires lineWrapping). */
  hangingIndent?: boolean;
  /** Highlight fenced code blocks using lazy CodeMirror languages. */
  codeBlockHighlight?: boolean;
  /** Mirrors global editor lineWrapping so hanging indent activates only when wrapped. */
  lineWrapping?: boolean;
}

export interface EditorSettings {
  theme: ThemeMode;
  uiScale?: number; // Interface zoom percentage (85-150), default 100
  fontSize: number;
  tabSize: number;
  lineWrapping: boolean;
  minimap: boolean;
  autoSave: boolean;
  previewWidthRatio: number; // Ratio of split pane width (e.g. 0.5)
  tabBarPosition: TabBarPosition;
  tabBarWidth?: number; // Vertical tab bar width in pixels (clamped by TAB_BAR_WIDTH config)
  tabBarWrap?: boolean; // Multi-row wrapped horizontal tab bar (desktop top position only)
  showToolbar: boolean;
  showStatusBar: boolean;
  showTabBar: boolean;
  showLineNumbers: boolean;
  showWhitespace: boolean;
  autoCheckUpdates?: boolean;
  checkUpdateInterval?: number; // In hours: 0 (manual), 1, 3, 24
  mermaidTheme?: MermaidTheme;
  mermaidLook?: MermaidLook;
  mermaidFlowchartCurve?: MermaidFlowchartCurve;
  vectorExportScale?: VectorExportScale;
  tabIconTheme?: TabIconTheme;
  jsonTheme?: JsonTheme;
  /** Indentation used for JSON formatting and 2-way edits (default 2). */
  jsonIndent?: JsonIndentOption;
  /** Default expand depth for JSON Tree View (-1 = Expand All, default 2). */
  jsonDefaultExpandDepth?: JsonExpandDepth;
  /** Default view mode when JSON is table-compatible (default "tree"). */
  jsonDefaultView?: JsonDefaultView;
  /** Show numeric array indices (0:, 1:) in JSON Tree View (default true). */
  jsonShowArrayIndices?: boolean;
  /** Show collapsed item count badges in JSON Tree View (default true). */
  jsonShowItemCounts?: boolean;
  /** Automatically infer booleans/numbers/null/JSON when editing table cells (default true). */
  jsonSmartTypeCast?: boolean;
  /** Enable inline JSON syntax diagnostics in CodeMirror 6 (default true). */
  jsonSyntaxDiagnostics?: boolean;
  /** Show active-cursor JSONPath tooltip in CodeMirror 6 (default true). */
  jsonPathTooltip?: boolean;
  previewPerfPreset?: PreviewPerformancePreset;
  autocompleteMode?: AutocompleteMode;
  /** Periodic cloud auto-sync (defaults to off until user enables) */
  cloudAutoSyncEnabled?: boolean;
  /** Auto-sync interval in seconds (30 / 60 / 120 / 300), default 60 */
  cloudAutoSyncIntervalSec?: number;
  /** Target provider ID used for periodic auto-sync */
  cloudAutoSyncProviderId?: string | null;
  /** Default idle auto-lock minutes for Encrypted Workspaces (0 = never), default 15 */
  vaultAutoLockMinutes?: number;
  /** Sync active workspace to ?ws= query param (Back/Forward) and tab title ("Scripta - <name>") */
  syncWorkspaceUrlAndTitle?: boolean;
  /** Show colored icons inside dropdown/popup menus (default true) */
  colorfulMenuIcons?: boolean;
  /** Rainbow column coloring in CodeMirror 6 CSV/TSV editor (default true) */
  csvRainbowColors?: boolean;
  /** Active-cursor column tooltip in CodeMirror 6 CSV/TSV editor (default true) */
  csvColumnTooltip?: boolean;
  /** Built-in semantic type highlighting in CSV Preview (default true) */
  csvSemanticHighlight?: boolean;
  /** Default visibility of the row number (#) column for tabular previews (default true) */
  tableDefaultRowNumbers?: boolean;
  /** Default rows per page for tabular previews (25 / 50 / 100 / 250 / -1 All), default 50 */
  tableDefaultPageSize?: TablePageSize;
  /** Preferred Find & Replace presentation on desktop (mobile always uses compact). */
  findReplaceMode?: FindReplaceMode;
  /** Apply hanging indent to soft-wrapped Markdown list lines (default true) */
  markdownHangingIndent?: boolean;
  /** Lazy syntax highlighting for fenced code blocks in Markdown editor (default true) */
  markdownCodeBlockHighlight?: boolean;
  /** Position sync mode between Markdown editor and preview (default "bidirectional") */
  markdownScrollSync?: MarkdownScrollSyncMode;
  /** Double-click on Markdown preview to jump cursor to source line (default true) */
  markdownClickToJump?: boolean;
  /** Reading width for Markdown preview ("readable" ~78ch or "full", default "readable") */
  markdownMaxWidth?: MarkdownReadingWidth;
  /** Render inline/block LaTeX math equations with KaTeX in Markdown preview (default true) */
  markdownMathEnabled?: boolean;
  /** Treat single newlines as <br> in Markdown preview (GFM soft breaks, default false) */
  markdownBreaks?: boolean;
  /** Allow toggling GFM task list checkboxes directly from Markdown preview (default true) */
  markdownInteractiveCheckboxes?: boolean;
}

export interface RecentFileEntry {
  name: string;
  handle: FileSystemFileHandle;
  lastOpenedAt: number;
}

export interface DroppedFileItem {
  file: File;
  handlePromise?: Promise<FileSystemFileHandle | null>;
}
