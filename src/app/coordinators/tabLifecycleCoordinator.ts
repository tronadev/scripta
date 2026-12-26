import { useEditorStore } from "../../features/tabs/store";
import { dialog } from "../../shared/dialog/dialogStore";

/**
 * Application-layer coordinator for tab lifecycle operations that require
 * user confirmation dialogs. Keeps UI prompts out of command handlers & domain stores.
 */
export const tabLifecycleCoordinator = {
  async closeActiveTabWithConfirm(): Promise<void> {
    const { activeTabId, tabs, closeTab } = useEditorStore.getState();
    if (!activeTabId) return;

    const currentTab = tabs.find((t) => t.id === activeTabId);
    if (currentTab?.isModified) {
      const confirmed = await dialog.confirm({
        title: "Unsaved Changes",
        message: `File "${currentTab.name}" has unsaved changes.\nAre you sure you want to close it?`,
        confirmText: "Close Without Saving",
        cancelText: "Cancel",
        variant: "warning",
      });
      if (!confirmed) return;
    }

    closeTab(activeTabId);
  },

  async closeAllTabsWithConfirm(): Promise<void> {
    const { tabs, closeAllTabs } = useEditorStore.getState();
    const hasUnsaved = tabs.some((t) => t.isModified);
    if (hasUnsaved) {
      const confirmed = await dialog.confirm({
        title: "Unsaved Changes",
        message:
          "Some tabs have unsaved changes.\nAre you sure you want to close all tabs?",
        confirmText: "Close All",
        cancelText: "Cancel",
        variant: "warning",
      });
      if (!confirmed) return;
    }

    closeAllTabs();
  },
};
