import { create } from "zustand";
import type { SettingsCategory } from "../../features/settings/components/PreferencesModal";
import type { InsertPickerTab } from "../../features/editor/components/insert/insertPicker.types";
import type {
  ScriptRunResult,
  UserScript,
} from "../../features/scripts/types/script.types";

export type AppModalId =
  | "preferences"
  | "shortcutMapper"
  | "scriptManager"
  | "insertCharacter"
  | "appUpdate"
  | "about"
  | "installApp"
  | "mobileNavDrawer"
  | "mobileTabDrawer"
  | "cloudSync"
  | "workspaceInfo"
  | "tabInfo"
  | "goTo"
  | "domainMigration";

export interface OpenModalOptions {
  category?: SettingsCategory;
  insertTab?: InsertPickerTab;
  tabId?: string;
}

export interface ScriptNotification {
  message: string;
  variant: "success" | "error" | "info";
}

export interface UiStoreState {
  openModals: Partial<Record<AppModalId, boolean>>;
  preferencesCategory: SettingsCategory;
  insertPickerTab: InsertPickerTab;
  tabInfoTabId: string | null;
  runningScript: UserScript | null;
  scriptRunInitialResult: ScriptRunResult | null;
  scriptNotification: ScriptNotification | null;
  appUpdateRefreshToken: number;

  openModal: (id: AppModalId, options?: OpenModalOptions) => void;
  closeModal: (id: AppModalId) => void;
  toggleModal: (id: AppModalId) => void;
  openScriptRunner: (
    script: UserScript,
    initialResult?: ScriptRunResult | null,
  ) => void;
  closeScriptRunner: () => void;
  showScriptNotification: (notification: ScriptNotification) => void;
  clearScriptNotification: () => void;
  triggerAppUpdateRefresh: () => void;
}

export const useUiStore = create<UiStoreState>((set) => ({
  openModals: {},
  preferencesCategory: "general",
  insertPickerTab: "characters",
  tabInfoTabId: null,
  runningScript: null,
  scriptRunInitialResult: null,
  scriptNotification: null,
  appUpdateRefreshToken: 0,

  openModal: (id, options) => {
    set((state) => ({
      openModals: {
        ...state.openModals,
        ...(id === "mobileNavDrawer" ? { mobileTabDrawer: false } : {}),
        ...(id === "mobileTabDrawer" ? { mobileNavDrawer: false } : {}),
        [id]: true,
      },
      ...(id === "preferences" && options?.category
        ? { preferencesCategory: options.category }
        : {}),
      ...(id === "insertCharacter" && options?.insertTab
        ? { insertPickerTab: options.insertTab }
        : id === "insertCharacter"
          ? { insertPickerTab: "characters" }
          : {}),
      ...(id === "tabInfo" ? { tabInfoTabId: options?.tabId ?? null } : {}),
    }));
  },

  closeModal: (id) => {
    set((state) => ({
      openModals: { ...state.openModals, [id]: false },
      ...(id === "tabInfo" ? { tabInfoTabId: null } : {}),
    }));
  },

  toggleModal: (id) => {
    set((state) => ({
      openModals: { ...state.openModals, [id]: !state.openModals[id] },
    }));
  },

  openScriptRunner: (script, initialResult = null) => {
    set({ runningScript: script, scriptRunInitialResult: initialResult });
  },

  closeScriptRunner: () => {
    set({ runningScript: null, scriptRunInitialResult: null });
  },

  showScriptNotification: (notification) => {
    set({ scriptNotification: notification });
  },

  clearScriptNotification: () => {
    set({ scriptNotification: null });
  },

  triggerAppUpdateRefresh: () => {
    set((state) => ({
      appUpdateRefreshToken: state.appUpdateRefreshToken + 1,
    }));
  },
}));
