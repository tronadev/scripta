import { create } from "zustand";
import type { SettingsCategory } from "../../features/settings/components/PreferencesModal";
import type { ScriptMetadata } from "../../features/scripts/types/script.types";

export type AppModalId =
  | "preferences"
  | "shortcutMapper"
  | "scriptManager"
  | "insertCharacter"
  | "appUpdate"
  | "about"
  | "installApp"
  | "mobileTabDrawer"
  | "cloudSync"
  | "workspaceInfo"
  | "tabInfo"
  | "goTo";

export interface OpenModalOptions {
  category?: SettingsCategory;
}

export interface UiStoreState {
  openModals: Partial<Record<AppModalId, boolean>>;
  preferencesCategory: SettingsCategory;
  runningScript: ScriptMetadata | null;
  appUpdateRefreshToken: number;

  openModal: (id: AppModalId, options?: OpenModalOptions) => void;
  closeModal: (id: AppModalId) => void;
  toggleModal: (id: AppModalId) => void;
  openScriptRunner: (script: ScriptMetadata) => void;
  closeScriptRunner: () => void;
  triggerAppUpdateRefresh: () => void;
}

export const useUiStore = create<UiStoreState>((set) => ({
  openModals: {},
  preferencesCategory: "general",
  runningScript: null,
  appUpdateRefreshToken: 0,

  openModal: (id, options) => {
    set((state) => ({
      openModals: { ...state.openModals, [id]: true },
      ...(id === "preferences" && options?.category
        ? { preferencesCategory: options.category }
        : {}),
    }));
  },

  closeModal: (id) => {
    set((state) => ({
      openModals: { ...state.openModals, [id]: false },
    }));
  },

  toggleModal: (id) => {
    set((state) => ({
      openModals: { ...state.openModals, [id]: !state.openModals[id] },
    }));
  },

  openScriptRunner: (script) => {
    set({ runningScript: script });
  },

  closeScriptRunner: () => {
    set({ runningScript: null });
  },

  triggerAppUpdateRefresh: () => {
    set((state) => ({
      appUpdateRefreshToken: state.appUpdateRefreshToken + 1,
    }));
  },
}));
