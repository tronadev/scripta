import { create } from "zustand";
import type {
  SearchOptions,
  SearchTabType,
  WorkspaceMatchResult,
} from "../services/searchService";

export const DEFAULT_SEARCH_OPTIONS: SearchOptions = {
  findText: "",
  replaceText: "",
  matchCase: false,
  matchWholeWord: false,
  wrapAround: true,
  searchMode: "normal",
  inSelection: false,
  tabFilters: "",
  excludeFilters: "",
};

interface SearchSessionState {
  activeTab: SearchTabType;
  options: SearchOptions;
  showReplaceRow: boolean;
  statusMessage: string;
  matchIndex: number;
  matchTotal: number;
  hasInvalidRegex: boolean;
  markedLines: string[];
  markedCount: number;
  workspaceResults: WorkspaceMatchResult[];
  /** Tracks whether current open search session already preloaded editor selection. */
  preloadedForOpen: boolean;

  setActiveTab: (tab: SearchTabType) => void;
  setOptions: (options: SearchOptions) => void;
  patchOptions: (partial: Partial<SearchOptions>) => void;
  setShowReplaceRow: (show: boolean) => void;
  toggleReplaceRow: () => void;
  setStatusMessage: (message: string) => void;
  setMatchStats: (index: number, total: number, invalidRegex?: boolean) => void;
  setMarks: (count: number, lines: string[]) => void;
  setWorkspaceResults: (results: WorkspaceMatchResult[]) => void;
  setPreloadedForOpen: (preloaded: boolean) => void;
}

export const useSearchSessionStore = create<SearchSessionState>((set) => ({
  activeTab: "find",
  options: DEFAULT_SEARCH_OPTIONS,
  showReplaceRow: false,
  statusMessage: "",
  matchIndex: 0,
  matchTotal: 0,
  hasInvalidRegex: false,
  markedLines: [],
  markedCount: 0,
  workspaceResults: [],
  preloadedForOpen: false,

  setActiveTab: (activeTab) => set({ activeTab, statusMessage: "" }),
  setOptions: (options) => set({ options }),
  patchOptions: (partial) =>
    set((state) => ({ options: { ...state.options, ...partial } })),
  setShowReplaceRow: (showReplaceRow) => set({ showReplaceRow }),
  toggleReplaceRow: () =>
    set((state) => ({ showReplaceRow: !state.showReplaceRow })),
  setStatusMessage: (statusMessage) => set({ statusMessage }),
  setMatchStats: (matchIndex, matchTotal, hasInvalidRegex = false) =>
    set({ matchIndex, matchTotal, hasInvalidRegex }),
  setMarks: (markedCount, markedLines) => set({ markedCount, markedLines }),
  setWorkspaceResults: (workspaceResults) => set({ workspaceResults }),
  setPreloadedForOpen: (preloadedForOpen) => set({ preloadedForOpen }),
}));
