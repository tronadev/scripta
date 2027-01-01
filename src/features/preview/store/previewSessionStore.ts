import { create } from "zustand";
import type { CssCanvasTheme } from "../services/tabGroupAssetResolver";
import type { VectorCanvasBackground } from "../components/vectorCanvasOptions";
import type {
  LatexFontFamily,
  LatexPaperLayout,
  LatexScrollSyncMode,
} from "../services/latex/latexTypes";

/**
 * Per-tab snapshot of the preview panel's interactive state.
 * Persists across tab switches within the same browser session,
 * but resets on page reload (no persistence middleware).
 */
export interface TabPreviewSession {
  filterQuery: string;
  currentPage: number;
  /** Optional per-tab overrides; undefined inherits from global Preferences. */
  pageSize?: number;
  sortState: { column: string | null; direction: "asc" | "desc" | null };
  showRowNumbers?: boolean;
  /** CSS preview session preferences (reset on reload, cleared on tab close). */
  cssTemplateId?: string;
  cssCustomHtml?: string;
  cssShowHtmlEditor?: boolean;
  cssHtmlPaneRatio?: number;
  cssCanvasTheme?: CssCanvasTheme;
  cssTargetHtmlTabId?: string;
  /** Vector preview (Mermaid / SVG) pan/zoom/background state. */
  vectorZoom?: number;
  vectorPan?: { x: number; y: number };
  vectorCanvasBg?: VectorCanvasBackground;
  /** Standalone SVG preview inspection overlays (per-tab). */
  svgShowViewBox?: boolean;
  svgShowWireframe?: boolean;
  /** LaTeX preview display preferences (per-tab). */
  latexNumberSections?: boolean;
  latexNumberEquations?: boolean;
  latexPaperLayout?: LatexPaperLayout;
  latexFontFamily?: LatexFontFamily;
  latexScrollSync?: LatexScrollSyncMode;
  /** JSON preview display state (per-tab). */
  jsonViewMode?: "tree" | "table";
  jsonSelectedTableId?: string;
  jsonTreeFilterQuery?: string;
  jsonSortKeysView?: boolean;
}

const DEFAULT_SESSION: TabPreviewSession = {
  filterQuery: "",
  currentPage: 1,
  sortState: { column: null, direction: null },
};

interface PreviewSessionState {
  sessions: Record<string, TabPreviewSession>;
  /** Returns session for tabId, creating a default entry if absent. */
  getSession: (tabId: string) => TabPreviewSession;
  /** Merges a partial patch into the session for tabId. */
  updateSession: (tabId: string, patch: Partial<TabPreviewSession>) => void;
  /** Removes session when the tab is closed — prevents memory leaks. */
  clearSession: (tabId: string) => void;
}

export const usePreviewSessionStore = create<PreviewSessionState>((set, get) => ({
  sessions: {},

  getSession: (tabId: string): TabPreviewSession => {
    return get().sessions[tabId] ?? { ...DEFAULT_SESSION };
  },

  updateSession: (tabId: string, patch: Partial<TabPreviewSession>): void => {
    set((state) => ({
      sessions: {
        ...state.sessions,
        [tabId]: {
          ...(state.sessions[tabId] ?? { ...DEFAULT_SESSION }),
          ...patch,
        },
      },
    }));
  },

  clearSession: (tabId: string): void => {
    set((state) => {
      const next = { ...state.sessions };
      delete next[tabId];
      return { sessions: next };
    });
  },
}));
