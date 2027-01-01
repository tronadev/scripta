import React, { useEffect } from "react";
import {
  Plus,
  Info,
  Trash2,
  Check,
  Cloud,
  FolderOpen,
  Save,
  Lock,
  LockOpen,
} from "lucide-react";
import { useWorkspaceStore } from "../store/workspaceStore";
import { useWorkspaceKeyringVersion } from "../hooks/useWorkspaceVault";
import { workspaceKeyring } from "../security/workspaceKeyring";
import { workspaceCoordinator } from "../../../app/coordinators/workspaceCoordinator";
import {
  promptCreateWorkspace,
  promptDeleteWorkspace,
} from "../services/workspaceService";
import { loadWorkspaceFolderService } from "../utils/folderSyncSupport";
import { DropdownMenu } from "../../../shared/components/DropdownMenu";
import { dialog } from "../../../shared/dialog/dialogStore";
import { useUiStore } from "../../../app/store/uiStore";

export interface WorkspaceMenuItemsProps {
  onAfterSelect?: () => void;
}

export const WorkspaceMenuItems: React.FC<WorkspaceMenuItemsProps> = ({
  onAfterSelect,
}) => {
  useWorkspaceKeyringVersion();
  const workspaces = useWorkspaceStore((s) => s.workspaces);
  const activeWorkspaceId = useWorkspaceStore((s) => s.activeWorkspaceId);

  const activeWorkspace =
    workspaces.find((w) => w.id === activeWorkspaceId) || workspaces[0];
  const isActiveEncrypted = Boolean(activeWorkspace?.vault);
  const isActiveUnlocked =
    isActiveEncrypted &&
    Boolean(activeWorkspace && workspaceKeyring.hasKey(activeWorkspace.id));

  const isLinked = Boolean(
    activeWorkspace?.folderLinkedAt && activeWorkspace?.folderName,
  );

  // Prefetch folder/ZIP service when a linked workspace menu opens.
  useEffect(() => {
    if (isLinked) {
      void loadWorkspaceFolderService();
    }
  }, [isLinked]);

  const handleSaveWorkspace = async () => {
    if (!activeWorkspace) return;
    onAfterSelect?.();
    try {
      const { workspaceFolderService } = await loadWorkspaceFolderService();
      const result = await workspaceFolderService.saveWorkspace(
        activeWorkspace.id,
      );
      if (result === "no-folder") {
        // No folder linked — open picker to save as folder
        await workspaceFolderService.saveWorkspaceToFolder(activeWorkspace);
      } else if (result === "permission-denied") {
        await dialog.alert({
          title: "Permission Denied",
          message:
            "Scripta was denied write access to the linked folder. Please try again or re-link the folder from Workspace Information.",
          variant: "warning",
        });
      }
    } catch (err) {
      await dialog.alert({
        title: "Export Failed",
        message:
          err instanceof Error
            ? err.message
            : "Could not export the workspace.",
        variant: "warning",
      });
    }
  };

  return (
    <>
      {/* List of Workspaces */}
      {workspaces.map((ws) => {
        const isActive = ws.id === activeWorkspaceId;
        const isSynced = Boolean(ws.lastSyncedAt);
        const wsIsLinked = Boolean(ws.folderLinkedAt && ws.folderName);
        const wsIsEncrypted = Boolean(ws.vault);
        const wsIsLocked = wsIsEncrypted && !workspaceKeyring.hasKey(ws.id);
        const wsTabCount = ws.vault
          ? (ws.tabCount ?? ws.tabs.length)
          : ws.tabs.length;

        return (
          <DropdownMenu.Item
            key={ws.id}
            icon={
              isActive && <Check className="w-3.5 h-3.5 text-[var(--accent)]" />
            }
            label={
              <div className="flex items-center justify-between w-full pr-1">
                <span
                  className={
                    isActive
                      ? "font-semibold text-[var(--accent)]"
                      : "text-[var(--text-main)]"
                  }
                >
                  {ws.name}
                </span>
                <div className="flex items-center gap-1.5 ml-2 shrink-0">
                  {wsIsEncrypted && (
                    <span
                      title={
                        wsIsLocked
                          ? "Encrypted Workspace (Locked)"
                          : "Encrypted Workspace (Unlocked)"
                      }
                      className="inline-flex items-center"
                    >
                      {wsIsLocked ? (
                        <Lock className="w-3 h-3 text-[var(--status-warning-text)] shrink-0" />
                      ) : (
                        <LockOpen className="w-3 h-3 text-[var(--accent)] shrink-0" />
                      )}
                    </span>
                  )}
                  {isSynced && (
                    <span
                      title={
                        ws.lastSyncedProvider
                          ? `Synced to ${ws.lastSyncedProvider}`
                          : "Synced to Cloud"
                      }
                      className="inline-flex items-center"
                    >
                      <Cloud className="w-3 h-3 text-[var(--accent-blue)] shrink-0" />
                    </span>
                  )}
                  {wsIsLinked && (
                    <span title={`Linked to folder: ${ws.folderName}`}>
                      <FolderOpen className="w-3 h-3 text-[var(--accent-yellow)] shrink-0" />
                    </span>
                  )}
                  <span className="text-[0.625rem] text-[var(--text-muted)] font-mono">
                    {wsTabCount} {wsTabCount === 1 ? "tab" : "tabs"}
                  </span>
                </div>
              </div>
            }
            onSelect={() => {
              void workspaceCoordinator.switchWorkspace(ws.id);
              onAfterSelect?.();
            }}
          />
        );
      })}

      <DropdownMenu.Separator />

      {/* Create new workspace */}
      <DropdownMenu.Item
        icon={<Plus className="w-3.5 h-3.5 text-[var(--accent)]" />}
        label="New Workspace..."
        onSelect={() => {
          void promptCreateWorkspace();
          onAfterSelect?.();
        }}
      />

      {activeWorkspace && (
        <>
          {/* View Workspace Information */}
          <DropdownMenu.Item
            icon={<Info className="w-3.5 h-3.5 text-[var(--accent-blue)]" />}
            label="View Information..."
            commandId="workspace.info"
            onSelect={() => {
              useUiStore.getState().openModal("workspaceInfo");
              onAfterSelect?.();
            }}
          />

          {/* Lock Encrypted Workspace */}
          {isActiveUnlocked && (
            <DropdownMenu.Item
              icon={<Lock className="w-3.5 h-3.5 text-[var(--status-warning-text)]" />}
              label="Lock Workspace"
              onSelect={() => {
                void workspaceCoordinator.lockWorkspace(activeWorkspace.id);
                onAfterSelect?.();
              }}
            />
          )}

          {/* Save Workspace (only shown when linked to a local folder — Alt+S) */}
          {isLinked && (
            <DropdownMenu.Item
              icon={<Save className="w-3.5 h-3.5 text-[var(--accent)]" />}
              label={`Save to "${activeWorkspace.folderName}"`}
              commandId="workspace.save"
              onSelect={() => void handleSaveWorkspace()}
            />
          )}

          {/* Delete — only if more than 1 workspace */}
          {workspaces.length > 1 && (
            <DropdownMenu.Item
              icon={<Trash2 className="w-3.5 h-3.5" color="red" />}
              label="Delete Current..."
              onSelect={() => {
                void promptDeleteWorkspace(
                  activeWorkspace.id,
                  activeWorkspace.name,
                );
                onAfterSelect?.();
              }}
            />
          )}
        </>
      )}
    </>
  );
};
