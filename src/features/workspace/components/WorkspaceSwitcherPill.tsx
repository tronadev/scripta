import React from "react";
import { Folder, FolderCheck, FolderGit2, ShieldCheck } from "lucide-react";
import { useSettingsStore } from "../../settings/store/settingsStore";
import { useWorkspaceStore } from "../store/workspaceStore";
import { useIsWorkspaceLocked } from "../hooks/useWorkspaceVault";
import {
  resolveEffectiveSyncState,
  useSyncRuntimeStore,
} from "../../storage/store/syncRuntimeStore";
import { workspaceCoordinator } from "../../../app/coordinators/workspaceCoordinator";
import { DropdownMenu } from "../../../shared/components/DropdownMenu";
import { WorkspaceMenuItems } from "./WorkspaceMenuItems";
import { WorkspaceFolderSyncMenuItems } from "./WorkspaceFolderSyncMenuItems";

const CLOUD_DOT_COLORS: Record<string, string> = {
  syncing: "var(--accent-blue)",
  conflict: "var(--status-warning-text)",
  offline: "var(--status-danger-text)",
  "auth-expired": "var(--status-danger-text)",
  error: "var(--status-danger-text)",
  dirty: "var(--accent-yellow)",
};

export interface WorkspaceSwitcherPillProps {
  /** `"compact"` fits horizontal TabBar; `"block"` fills vertical TabBar & mobile drawer footer. */
  variant?: "compact" | "block";
  /** Desktop popup horizontal alignment (`"left"` when docked on left edge). */
  align?: "left" | "right";
  className?: string;
}

/**
 * Shared Workspace Quick Switcher, Folder/Cloud Sync indicator, and Vault Lock pill.
 * Renders as anchored popups on desktop and bottom sheets on mobile via DropdownMenu.
 */
export const WorkspaceSwitcherPill: React.FC<WorkspaceSwitcherPillProps> = ({
  variant = "compact",
  align = "right",
  className = "",
}) => {
  const workspaces = useWorkspaceStore((s) => s.workspaces);
  const activeWorkspaceId = useWorkspaceStore((s) => s.activeWorkspaceId);
  const activeWorkspace =
    workspaces.find((w) => w.id === activeWorkspaceId) || workspaces[0];
  const isWorkspaceLocked = useIsWorkspaceLocked(activeWorkspace?.id);
  const isFolderLinked = Boolean(
    activeWorkspace?.folderLinkedAt && activeWorkspace?.folderName,
  );
  const isEncryptedUnlocked =
    Boolean(activeWorkspace?.vault) && !isWorkspaceLocked;

  const autoSyncEnabled = useSettingsStore(
    (s) => s.settings.cloudAutoSyncEnabled ?? false,
  );
  const rawSyncRuntime = useSyncRuntimeStore((s) =>
    activeWorkspace ? s.byWorkspace[activeWorkspace.id] : undefined,
  );
  const syncRuntime = resolveEffectiveSyncState(
    activeWorkspace,
    rawSyncRuntime,
  );

  const showCloudDot =
    !isWorkspaceLocked &&
    (Boolean(activeWorkspace?.lastSyncedAt) ||
      autoSyncEnabled ||
      Boolean(syncRuntime && syncRuntime.phase !== "idle"));
  const phase = syncRuntime?.phase;
  const cloudDotColor = (phase && CLOUD_DOT_COLORS[phase]) || "var(--accent)";
  const cloudDotTitle = syncRuntime?.lastError
    ? `Folder & Cloud Sync — ${syncRuntime.lastError}`
    : showCloudDot
      ? `Folder & Cloud Sync (${phase ?? "synced"})`
      : "Folder & Cloud Sync";

  const isBlock = variant === "block";
  const wsName = activeWorkspace?.name || "Workspace";
  const FolderIcon = isFolderLinked ? FolderCheck : Folder;
  const folderIconColor = activeWorkspace?.lastSyncedAt
    ? "text-[var(--accent-blue)]"
    : "text-[var(--accent-yellow)]";

  const iconBtnPad = isBlock ? "px-2" : "px-1.5";
  const caret = (
    <span className="text-[0.5625rem] text-[var(--text-muted)] shrink-0">▾</span>
  );
  const btnHeight = isBlock ? "h-9 md:h-8" : "h-6";
  const ghostBtn = `${btnHeight} flex items-center rounded-sm hover:bg-[var(--bg-tab-hover)] transition-colors cursor-pointer`;

  return (
    <div
      className={`flex items-center ${
        isBlock ? "w-full gap-1" : "gap-0.5"
      } ${className}`}
    >
      <div className={isBlock ? "flex-1 min-w-0" : ""}>
        <DropdownMenu
          align={align}
          alignGutter
          mobilePresentation="sheet"
          mobileTitle="Workspace"
          containerClassName={isBlock ? "block w-full" : "inline-flex"}
          trigger={
            <button
              type="button"
              className={`${ghostBtn} gap-1.5 ${
                isBlock ? "w-full px-2 justify-between" : "px-1.5"
              }`}
              title={`Active Workspace: ${wsName}${isFolderLinked ? ` (Linked to "${activeWorkspace?.folderName}")` : ""}${activeWorkspace?.lastSyncedAt ? " · Cloud Synced" : ""}`}
              aria-label={`Workspace: ${wsName}`}
            >
              <span className="flex items-center gap-1.5 min-w-0">
                <FolderIcon className={`w-3.5 h-3.5 shrink-0 ${folderIconColor}`} />
                <span
                  className={`truncate text-xs text-[var(--text-main)] font-medium ${
                    isBlock ? "" : "max-w-[110px]"
                  }`}
                >
                  {wsName}
                </span>
              </span>
              {caret}
            </button>
          }
        >
          <WorkspaceMenuItems />
        </DropdownMenu>
      </div>

      <span
        aria-hidden="true"
        className={`w-px bg-[var(--border-subtle)] shrink-0 ${
          isBlock ? "h-4" : "h-3.5"
        }`}
      />

      <DropdownMenu
        align={align}
        alignGutter
        mobilePresentation="sheet"
        mobileTitle="Folder & Cloud Sync"
        containerClassName="inline-flex shrink-0"
        trigger={
          <button
            type="button"
            className={`${ghostBtn} justify-center gap-1 text-[var(--accent-blue)] ${iconBtnPad}`}
            title={cloudDotTitle}
            aria-label="Folder & Cloud Sync"
          >
            <span className="relative inline-flex shrink-0">
              <FolderGit2 className="w-3.5 h-3.5" />
              {showCloudDot && (
                <span
                  style={{ backgroundColor: cloudDotColor }}
                  className={`absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full ring-1 ring-[var(--bg-toolbar)] ${
                    phase === "syncing" ? "animate-pulse" : ""
                  }`}
                />
              )}
            </span>
            {caret}
          </button>
        }
      >
        <WorkspaceFolderSyncMenuItems />
      </DropdownMenu>

      {isEncryptedUnlocked && activeWorkspace && (
        <button
          type="button"
          onClick={() =>
            void workspaceCoordinator.lockWorkspace(activeWorkspace.id)
          }
          className={`${ghostBtn} justify-center text-[var(--accent)] hover:bg-[var(--status-warning-bg)] hover:text-[var(--status-warning-text)] ${
            isBlock ? "px-2 shrink-0" : "px-1.5"
          }`}
          title="Lock Encrypted Workspace (Vault)"
          aria-label="Lock Encrypted Workspace"
        >
          <ShieldCheck className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
};
