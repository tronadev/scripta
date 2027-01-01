import React, { useEffect } from "react";
import {
  FolderOpen,
  FolderDown,
  HardDrive,
  Cloud,
  FolderArchive,
} from "lucide-react";
import { useWorkspaceStore } from "../store/workspaceStore";
import { useIsWorkspaceLocked } from "../hooks/useWorkspaceVault";
import {
  isFSASupported as checkFSASupported,
  loadWorkspaceFolderService,
} from "../utils/folderSyncSupport";
import { DropdownMenu } from "../../../shared/components/DropdownMenu";
import { dialog } from "../../../shared/dialog/dialogStore";
import { useUiStore } from "../../../app/store/uiStore";

export interface WorkspaceFolderSyncMenuItemsProps {
  onAfterSelect?: () => void;
  showIcon?: boolean;
}

/**
 * Reusable menu items for folder sync, ZIP import/export, & cloud actions:
 * - Open Folder as Workspace (disabled when File System Access API is unavailable)
 * - Import Workspace from ZIP...
 * - Save Workspace as Folder / Download Workspace as ZIP
 * - Cloud Sync & Backup...
 */
export const WorkspaceFolderSyncMenuItems: React.FC<
  WorkspaceFolderSyncMenuItemsProps
> = ({ onAfterSelect, showIcon = true }) => {
  const workspaces = useWorkspaceStore((s) => s.workspaces);
  const activeWorkspaceId = useWorkspaceStore((s) => s.activeWorkspaceId);
  const activeWorkspace =
    workspaces.find((w) => w.id === activeWorkspaceId) || workspaces[0];
  const isActiveLocked = useIsWorkspaceLocked(activeWorkspace?.id ?? null);
  const isFSASupported = checkFSASupported();

  // Prefetch folder/ZIP service when the menu opens to preserve user activation.
  useEffect(() => {
    void loadWorkspaceFolderService();
  }, []);

  return (
    <>
      {/* Cloud Sync & Backup — Alt+Shift+C */}
      <DropdownMenu.Item
        icon={
          showIcon && (
            <Cloud className="w-3.5 h-3.5 text-[var(--accent-blue)]" />
          )
        }
        label="Cloud Sync & Backup..."
        commandId="workspace.cloudSync"
        onSelect={() => {
          useUiStore.getState().openModal("cloudSync");
          onAfterSelect?.();
        }}
      />

      <DropdownMenu.Separator />

      {/* Open Folder as Workspace — Alt+O */}
      <DropdownMenu.Item
        icon={
          showIcon && (
            <FolderOpen className="w-3.5 h-3.5 text-[var(--accent-yellow)]" />
          )
        }
        label="Open Folder as Workspace"
        commandId="workspace.openFolder"
        disabled={!isFSASupported}
        title={
          !isFSASupported
            ? "Requires a Chromium browser (File System Access API)"
            : undefined
        }
        onSelect={() => {
          void loadWorkspaceFolderService().then((m) =>
            m.workspaceFolderService.openFolderAsWorkspace(),
          );
          onAfterSelect?.();
        }}
      />

      {/* Import Workspace from ZIP (works in all browsers) */}
      <DropdownMenu.Item
        icon={
          showIcon && (
            <FolderArchive className="w-3.5 h-3.5 text-[var(--accent)]" />
          )
        }
        label="Import Workspace from ZIP..."
        onSelect={() => {
          void loadWorkspaceFolderService().then((m) =>
            m.workspaceFolderService.importWorkspaceFromZip(),
          );
          onAfterSelect?.();
        }}
      />

      {/* Save Workspace as Folder — Alt+Shift+S */}
      <DropdownMenu.Item
        icon={
          showIcon &&
          (isFSASupported ? (
            <FolderDown className="w-3.5 h-3.5 text-[var(--accent-purple)]" />
          ) : (
            <HardDrive className="w-3.5 h-3.5 text-[var(--accent-purple)]" />
          ))
        }
        label={
          isFSASupported
            ? "Save Workspace as Folder..."
            : "Download Workspace as ZIP"
        }
        commandId="workspace.saveFolder"
        disabled={!activeWorkspace || isActiveLocked}
        title={
          isActiveLocked
            ? "Unlock this workspace before exporting"
            : undefined
        }
        onSelect={() => {
          if (activeWorkspace) {
            void loadWorkspaceFolderService()
              .then((m) =>
                m.workspaceFolderService.saveWorkspaceToFolder(activeWorkspace),
              )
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
          onAfterSelect?.();
        }}
      />
    </>
  );
};
