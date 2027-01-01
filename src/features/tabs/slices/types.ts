import type { StateCreator } from "zustand";
import type {
  FileTab,
  PreviewMode,
  CursorPosition,
  SupportedEncoding,
  SupportedLanguage,
  RecentFileEntry,
  DroppedFileItem,
  TabGroup,
  TabGroupColor,
} from "../../../core/types/file.types";
import type { ExternalAlertData } from "../../editor/components/ExternalFileAlertModal";

export type TabGroupMoveTarget =
  | { type: "end" }
  | { type: "tab"; tabId: string }
  | { type: "group"; groupId: string };

export interface CreateTabInGroupOptions {
  name?: string;
  content?: string;
  language?: SupportedLanguage;
  activate?: boolean;
}

export interface TabsSlice {
  tabs: FileTab[];
  tabGroups: TabGroup[];
  activeTabId: string | null;
  recentTabIds: string[];
  activeCursorPos: CursorPosition;

  createTab: (name?: string, content?: string, lang?: string) => void;
  createTabGroup: (
    name: string,
    color: TabGroupColor,
    initialTabId?: string,
  ) => string;
  assignTabToGroup: (tabId: string, groupId: string | null) => void;
  updateTabGroup: (
    groupId: string,
    patch: Partial<Pick<TabGroup, "name" | "color" | "collapsed">>,
  ) => void;
  toggleTabGroupCollapse: (groupId: string) => void;
  ungroupTabGroup: (groupId: string) => void;
  closeTabGroup: (groupId: string) => Promise<void>;
  createTabInGroup: (
    groupId: string,
    options?: CreateTabInGroupOptions,
  ) => string;
  closeTab: (id: string) => void;
  closeOtherTabs: (id: string) => Promise<void>;
  closeToRightTabs: (id: string) => Promise<void>;
  closeSavedTabs: () => void;
  closeAllTabs: () => void;
  closeAllTabsWithPrompt: () => Promise<void>;
  togglePinTab: (id: string) => void;
  toggleLockTab: (id: string) => void;
  renameTab: (id: string, newName: string) => void;
  extractTab: (tabId: string) => FileTab | null;
  hydrateSession: (
    tabs: FileTab[],
    activeTabId: string | null,
    tabGroups?: TabGroup[],
  ) => void;
  reorderTabs: (fromIndex: number, toIndex: number) => void;
  moveTabToEnd: (tabId: string) => void;
  moveTabGroupToTarget: (groupId: string, target: TabGroupMoveTarget) => void;
  setActiveTab: (id: string) => void;
  updateTabContent: (id: string, content: string) => void;
  updateCursorPos: (id: string, pos: CursorPosition) => void;
  updateTabBookmarks: (id: string, bookmarks: number[]) => void;
  setLanguageForActiveTab: (lang: SupportedLanguage) => void;
  convertLineEnding: (tabId: string, target: "CRLF" | "LF") => void;
  setEncodingForActiveTab: (encoding: SupportedEncoding) => Promise<void>;
  convertEncodingForActiveTab: (encoding: SupportedEncoding) => Promise<void>;
  insertDateTime: (tabId: string, format?: "short" | "long") => void;
}

export interface FileIoSlice {
  recentFiles: RecentFileEntry[];
  closedFilesStack: RecentFileEntry[];
  flushCurrentTabContent?: () => void;

  openFileAction: () => Promise<void>;
  openDroppedFiles: (
    itemsOrFiles: FileList | DataTransferItemList | DroppedFileItem[],
  ) => Promise<void>;
  appendDroppedFilesToActiveTab: (
    itemsOrFiles: FileList | DataTransferItemList | DroppedFileItem[],
    insertCallback?: (text: string) => void,
  ) => Promise<void>;
  saveCurrentTab: () => Promise<void>;
  saveCurrentTabAs: () => Promise<void>;
  reopenClosedFile: () => Promise<void>;
  openRecentFile: (entry: RecentFileEntry) => Promise<void>;
  clearRecentFiles: () => Promise<void>;
}

export interface ExternalWatcherSlice {
  externalAlert: ExternalAlertData | null;

  checkActiveTabExternalChanges: () => Promise<void>;
  handleExternalKeepContent: (tabId: string) => void;
  handleExternalCloseTab: (tabId: string) => void;
  handleExternalReloadDisk: (
    tabId: string,
    newContent: string,
    diskLastModified: number,
    newEncoding?: SupportedEncoding,
    newRawBytes?: Uint8Array,
  ) => void;
  handleExternalKeepMyChanges: (tabId: string) => void;
  clearExternalAlert: () => void;
}

export interface SettingsViewSlice {
  previewMode: PreviewMode;
  isSearching: boolean;
  bypassedPreviewTabIds: string[];

  initStore: () => Promise<{ isFreshSession: boolean }>;
  bypassPreviewThreshold: (tabId: string) => void;
  resetBypassedPreviewThreshold: (tabId?: string) => void;
  setPreviewMode: (mode: PreviewMode) => void;
  toggleSearch: (show?: boolean) => void;
}

export type EditorState = TabsSlice &
  FileIoSlice &
  ExternalWatcherSlice &
  SettingsViewSlice;

export type EditorSliceCreator<T> = StateCreator<EditorState, [], [], T>;
