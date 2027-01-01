import { useEffect } from "react";
import { commandBus } from "../../core/commands/commandBus";
import { useEditorStore } from "../../features/tabs/store";
import { useSettingsStore } from "../../features/settings/store/settingsStore";
import { useWorkspaceStore } from "../../features/workspace/store/workspaceStore";
import { loadWorkspaceFolderService } from "../../features/workspace/utils/folderSyncSupport";
import { dialog } from "../../shared/dialog/dialogStore";
import { tabLifecycleCoordinator } from "../coordinators/tabLifecycleCoordinator";
import { useUiStore } from "../store/uiStore";
import type { useEditorCommands } from "../../features/editor/hooks/useEditorCommands";

export function useAppCommands(
  editorCmds: ReturnType<typeof useEditorCommands>,
): void {
  useEffect(() => {
    const getActiveWorkspace = () => {
      const { workspaces, activeWorkspaceId } = useWorkspaceStore.getState();
      return workspaces.find((w) => w.id === activeWorkspaceId);
    };

    const unregister = commandBus.registerMany({
      // --- File ---
      "file.new": () => useEditorStore.getState().createTab(),
      "file.open": () => void useEditorStore.getState().openFileAction(),
      "file.save": () => {
        useEditorStore.getState().flushCurrentTabContent?.();
        void useEditorStore.getState().saveCurrentTab();
      },
      "file.saveAs": () => {
        useEditorStore.getState().flushCurrentTabContent?.();
        void useEditorStore.getState().saveCurrentTabAs();
      },
      "file.reopenClosed": () =>
        void useEditorStore.getState().reopenClosedFile(),
      "file.toggleBookmark": () => editorCmds.toggleBookmark(),
      "file.nextBookmark": () => {
        editorCmds.nextBookmark();
      },
      "file.prevBookmark": () => {
        editorCmds.prevBookmark();
      },
      "file.clearBookmarks": () => editorCmds.clearBookmarks(),
      "file.tabInfo": () => useUiStore.getState().openModal("tabInfo"),
      "file.closeTab": () => void tabLifecycleCoordinator.closeActiveTabWithConfirm(),
      "file.closeAll": () => void tabLifecycleCoordinator.closeAllTabsWithConfirm(),

      // --- Workspace ---
      "workspace.save": () => {
        const ws = getActiveWorkspace();
        if (!ws) return;
        void loadWorkspaceFolderService()
          .then(async ({ workspaceFolderService }) => {
            const result = await workspaceFolderService.saveWorkspace(ws.id);
            if (result === "no-folder") {
              await workspaceFolderService.saveWorkspaceToFolder(ws);
            }
          })
          .catch((err: unknown) => {
            void dialog.alert({
              title: "Export Failed",
              message:
                err instanceof Error
                  ? err.message
                  : "Could not export the workspace.",
              variant: "warning",
            });
          });
      },
      "workspace.saveFolder": () => {
        const ws = getActiveWorkspace();
        if (ws) {
          void loadWorkspaceFolderService()
            .then((m) => m.workspaceFolderService.saveWorkspaceToFolder(ws))
            .catch((err: unknown) => {
              void dialog.alert({
                title: "Export Failed",
                message:
                  err instanceof Error
                    ? err.message
                    : "Could not export the workspace.",
                variant: "warning",
              });
            });
        }
      },
      "workspace.openFolder": () => {
        void loadWorkspaceFolderService().then((m) =>
          m.workspaceFolderService.openFolderAsWorkspace(),
        );
      },
      "workspace.cloudSync": () =>
        useUiStore.getState().openModal("cloudSync"),
      "workspace.info": () =>
        useUiStore.getState().openModal("workspaceInfo"),

      // --- Edit ---
      "edit.findReplace": () => useEditorStore.getState().toggleSearch(true),
      "edit.goTo": () => useUiStore.getState().openModal("goTo"),
      "edit.duplicateLine": () => editorCmds.duplicateLine(),
      "edit.deleteLine": () => editorCmds.deleteLine(),
      "edit.moveLineUp": () => editorCmds.moveLineUp(),
      "edit.moveLineDown": () => editorCmds.moveLineDown(),
      "edit.joinLines": () => editorCmds.joinLines(),
      "edit.toggleComment": () => editorCmds.toggleComment(),
      "edit.toggleBlockComment": () => editorCmds.toggleBlockComment(),
      "edit.toUpperCase": () => editorCmds.toUpperCase(),
      "edit.toLowerCase": () => editorCmds.toLowerCase(),
      "edit.toProperCase": () => editorCmds.toProperCase(),
      "edit.toTitleCase": () => editorCmds.toTitleCase(),
      "edit.invertCase": () => editorCmds.invertCase(),
      "edit.sortAsc": () => editorCmds.sortLinesAscending(),
      "edit.sortDesc": () => editorCmds.sortLinesDescending(),
      "edit.sortIntAsc": () => editorCmds.sortLinesIntegerAsc(),
      "edit.sortIntDesc": () => editorCmds.sortLinesIntegerDesc(),
      "edit.trimTrailing": () => editorCmds.trimTrailing(),
      "edit.trimLeading": () => editorCmds.trimLeading(),
      "edit.trimBoth": () => editorCmds.trimBoth(),
      "edit.eolToSpace": () => editorCmds.eolToSpace(),
      "edit.removeEmptyLines": () => editorCmds.removeEmptyLines(),
      "edit.removeDuplicateLines": () => editorCmds.removeDuplicateLines(),
      "edit.convertEolCRLF": () => editorCmds.convertLineEnding("CRLF"),
      "edit.convertEolLF": () => editorCmds.convertLineEnding("LF"),
      "edit.insertDateTimeShort": () => editorCmds.insertDateTime("short"),
      "edit.insertDateTimeLong": () => editorCmds.insertDateTime("long"),
      "edit.insertCharacter": () =>
        useUiStore.getState().openModal("insertCharacter", { insertTab: "characters" }),
      "edit.insertEmoticon": () =>
        useUiStore.getState().openModal("insertCharacter", { insertTab: "emoticons" }),
      "edit.toggleUnicodeHex": () => editorCmds.toggleUnicodeHex(),
      "edit.formatJson": () => editorCmds.formatJson(),
      "edit.minifyJson": () => editorCmds.minifyJson(),
      "edit.sortJsonKeys": () => editorCmds.sortJsonKeys(),

      // --- View ---
      "view.splitMode": () => useEditorStore.getState().setPreviewMode("split"),
      "view.editorOnly": () =>
        useEditorStore.getState().setPreviewMode("editor-only"),
      "view.previewOnly": () =>
        useEditorStore.getState().setPreviewMode("preview-only"),
      "view.toggleToolbar": () => useSettingsStore.getState().toggleToolbar(),
      "view.toggleStatusBar": () =>
        useSettingsStore.getState().toggleStatusBar(),
      "view.toggleTabBar": () => useSettingsStore.getState().toggleTabBar(),
      "view.toggleLineNumbers": () =>
        useSettingsStore.getState().toggleLineNumbers(),
      "view.toggleWhitespace": () =>
        useSettingsStore.getState().toggleWhitespace(),
      "view.toggleWordWrap": () =>
        useSettingsStore.getState().toggleLineWrapping(),
      "view.cycleTheme": () => {
        const s = useSettingsStore.getState();
        const order = ["light", "dark", "system"] as const;
        const next = order[(order.indexOf(s.settings.theme) + 1) % order.length];
        s.setTheme(next);
      },
      "view.foldAll": () => editorCmds.foldAll(),
      "view.unfoldAll": () => editorCmds.unfoldAll(),
      "view.zoomIn": () => useSettingsStore.getState().setFontSize(2),
      "view.zoomOut": () => useSettingsStore.getState().setFontSize(-2),
      "view.zoomReset": () => useSettingsStore.getState().resetFontSize(),
      "view.fullScreen": () => {
        if (!document.fullscreenElement) {
          void document.documentElement.requestFullscreen();
        } else {
          void document.exitFullscreen();
        }
      },

      // --- Scripts & Settings ---
      "scripts.manager": () =>
        useUiStore.getState().openModal("scriptManager"),
      "settings.preferences": () =>
        useUiStore.getState().openModal("preferences"),
      "settings.shortcutMapper": () =>
        useUiStore.getState().openModal("shortcutMapper"),
    });

    return unregister;
  }, [editorCmds]);
}
