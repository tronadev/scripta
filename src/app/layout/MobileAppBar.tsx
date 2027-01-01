import React, { useEffect, useRef } from "react";
import { FolderCheck, Lock, Menu, ShieldCheck } from "lucide-react";
import { useEditorStore } from "../../features/tabs/store";
import { promptRenameTab } from "../../features/tabs/services/promptRenameTab";
import { useSettingsStore } from "../../features/settings/store/settingsStore";
import { useWorkspaceStore } from "../../features/workspace/store/workspaceStore";
import { useIsWorkspaceLocked } from "../../features/workspace/hooks/useWorkspaceVault";
import {
  resolveEffectiveSyncState,
  useSyncRuntimeStore,
} from "../../features/storage/store/syncRuntimeStore";
import { useUiStore } from "../store/uiStore";
import { APP_TITLE } from "../../core/constants/app";
import { Z_INDEX } from "../../core/constants/zIndex";
import { MdiIcon } from "../../shared/components/MdiIcon";
import {
  getFileIconConfig,
  LOCK_ICON_PATH,
} from "../../core/constants/fileTypeIcons";

/**
 * Compact touch-first AppBar for mobile viewports (`< 768px`).
 * - Leading (`☰`): opens Left Navigation Drawer (`mobileNavDrawer`).
 * - Center: active file & workspace summary; tapping opens `tabInfo` (or `workspaceInfo` when empty / locked).
 * - Trailing (`[PanelRight N]`): opens Right Tab Drawer (`mobileTabDrawer`).
 */
export const MobileAppBar: React.FC = () => {
  const tabs = useEditorStore((s) => s.tabs);
  const activeTabId = useEditorStore((s) => s.activeTabId);
  const activeTab = tabs.find((t) => t.id === activeTabId);
  const tabIconTheme = useSettingsStore(
    (s) => s.settings.tabIconTheme || "vibrant",
  );
  const workspaces = useWorkspaceStore((s) => s.workspaces);
  const activeWorkspaceId = useWorkspaceStore((s) => s.activeWorkspaceId);
  const activeWorkspace =
    workspaces.find((w) => w.id === activeWorkspaceId) || workspaces[0];
  const isWorkspaceLocked = useIsWorkspaceLocked(activeWorkspace?.id);
  const isEncryptedUnlocked =
    Boolean(activeWorkspace?.vault) && !isWorkspaceLocked;
  const isFolderLinked = Boolean(
    activeWorkspace?.folderLinkedAt && activeWorkspace?.folderName,
  );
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

  const openModal = useUiStore((s) => s.openModal);
  const isNavOpen = Boolean(useUiStore((s) => s.openModals.mobileNavDrawer));
  const isTabsOpen = Boolean(useUiStore((s) => s.openModals.mobileTabDrawer));

  const longPressTimerRef = useRef<number | null>(null);
  const longPressStartRef = useRef<{ x: number; y: number } | null>(null);
  const longPressTriggeredRef = useRef(false);

  const clearLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    longPressStartRef.current = null;
  };

  useEffect(() => clearLongPress, []);

  const showCloudDot =
    !isWorkspaceLocked &&
    (Boolean(activeWorkspace?.lastSyncedAt) ||
      autoSyncEnabled ||
      Boolean(syncRuntime && syncRuntime.phase !== "idle"));
  const cloudDotColor =
    syncRuntime?.phase === "syncing"
      ? "var(--accent-blue)"
      : syncRuntime?.phase === "conflict"
        ? "var(--status-warning-text)"
        : syncRuntime?.phase === "offline" ||
            syncRuntime?.phase === "auth-expired" ||
            syncRuntime?.phase === "error"
          ? "var(--status-danger-text)"
          : syncRuntime?.phase === "dirty"
            ? "var(--accent-yellow)"
            : "var(--accent)";

  const iconConfig = activeTab
    ? getFileIconConfig(
        activeTab.language,
        activeTab.previewType,
        activeTab.name,
        tabIconTheme,
      )
    : null;
  const isLinkedOrSaved = Boolean(
    activeTab && (activeTab.fileHandle || activeTab.lastSavedAt),
  );
  const activeIconColor = isLinkedOrSaved && iconConfig
    ? iconConfig.color
    : "var(--text-muted)";

  const handleCenterClick = () => {
    if (longPressTriggeredRef.current) {
      longPressTriggeredRef.current = false;
      return;
    }
    if (isWorkspaceLocked || !activeTab) {
      openModal("workspaceInfo");
      return;
    }
    openModal("tabInfo");
  };

  const handleCenterPointerDown = (e: React.PointerEvent) => {
    if (isWorkspaceLocked || !activeTab) return;
    if (e.button !== 0 && e.pointerType === "mouse") return;
    clearLongPress();
    longPressTriggeredRef.current = false;
    longPressStartRef.current = { x: e.clientX, y: e.clientY };

    const tabToRename = activeTab;
    longPressTimerRef.current = window.setTimeout(() => {
      longPressTimerRef.current = null;
      longPressStartRef.current = null;
      longPressTriggeredRef.current = true;
      if ("vibrate" in navigator) {
        try {
          navigator.vibrate?.(35);
        } catch {
          // ignore vibration errors
        }
      }
      void promptRenameTab(tabToRename);
    }, 450);
  };

  const handleCenterPointerMove = (e: React.PointerEvent) => {
    if (!longPressStartRef.current) return;
    const dist = Math.hypot(
      e.clientX - longPressStartRef.current.x,
      e.clientY - longPressStartRef.current.y,
    );
    if (dist > 10) {
      clearLongPress();
    }
  };

  return (
    <header
      style={{ zIndex: Z_INDEX.MENUBAR }}
      className="flex md:hidden h-11 bg-[var(--bg-toolbar)] border-b border-[var(--border-color)] px-1.5 items-center justify-between gap-1 shrink-0 select-none relative"
    >
      {/* Leading: Navigation Drawer trigger */}
      <button
        type="button"
        onClick={() => openModal("mobileNavDrawer")}
        aria-label="Open navigation menu"
        aria-expanded={isNavOpen}
        className="w-10 h-9 rounded-md flex items-center justify-center text-[var(--text-main)] hover:bg-[var(--bg-tab-hover)] active:bg-[var(--bg-tab-hover)] transition-colors shrink-0 cursor-pointer"
      >
        <Menu className="w-5 h-5" />
      </button>

      {/* Center: Active file / Workspace trigger */}
      <button
        type="button"
        onClick={handleCenterClick}
        onPointerDown={handleCenterPointerDown}
        onPointerMove={handleCenterPointerMove}
        onPointerUp={clearLongPress}
        onPointerLeave={clearLongPress}
        onPointerCancel={clearLongPress}
        onContextMenu={(e) => {
          if (!isWorkspaceLocked && activeTab) {
            e.preventDefault();
          }
        }}
        title={
          !isWorkspaceLocked && activeTab
            ? "Tap for Tab Info • Hold to Rename"
            : undefined
        }
        aria-label={
          isWorkspaceLocked
            ? `Workspace information: ${activeWorkspace?.name ?? "Locked Workspace"}`
            : activeTab
              ? `Tab information: ${activeTab.name}`
              : "Workspace information"
        }
        className="flex-1 min-w-0 h-9 px-2 rounded-md flex flex-col items-center justify-center hover:bg-[var(--bg-tab-hover)] active:bg-[var(--bg-tab-hover)] transition-colors cursor-pointer"
      >
        {isWorkspaceLocked ? (
          <>
            <span className="flex items-center gap-1.5 max-w-full min-w-0 text-xs font-semibold text-[var(--text-highlight)]">
              <Lock className="w-3.5 h-3.5 text-[var(--status-warning-text)] shrink-0" />
              <span className="truncate">
                {activeWorkspace?.name ?? "Locked Workspace"}
              </span>
            </span>
            <span className="text-[0.625rem] leading-tight text-[var(--status-warning-text)] truncate max-w-full">
              Locked Workspace
            </span>
          </>
        ) : activeTab && iconConfig ? (
          <>
            <span className="flex items-center gap-1.5 max-w-full min-w-0 text-xs font-semibold text-[var(--text-highlight)]">
              <MdiIcon
                path={activeTab.isLocked ? LOCK_ICON_PATH : iconConfig.path}
                size={14}
                color={activeIconColor}
                className="w-3.5 h-3.5 shrink-0"
              />
              {activeTab.isModified && (
                <span
                  aria-label="Unsaved changes"
                  className="text-[var(--accent-red)] font-bold shrink-0"
                >
                  *
                </span>
              )}
              <span className="truncate font-mono">{activeTab.name}</span>
            </span>
            <span className="flex items-center gap-1 max-w-full min-w-0 text-[0.625rem] leading-tight text-[var(--text-muted)]">
              {isEncryptedUnlocked && (
                <ShieldCheck className="w-2.5 h-2.5 text-[var(--accent)] shrink-0" />
              )}
              {isFolderLinked && (
                <FolderCheck className="w-2.5 h-2.5 text-[var(--accent)] shrink-0" />
              )}
              <span className="truncate">
                {activeWorkspace?.name ?? "Workspace"}
              </span>
              {showCloudDot && (
                <span
                  aria-hidden="true"
                  style={{ backgroundColor: cloudDotColor }}
                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                    syncRuntime?.phase === "syncing" ? "animate-pulse" : ""
                  }`}
                />
              )}
            </span>
          </>
        ) : (
          <>
            <span className="flex items-center gap-1.5 max-w-full min-w-0 text-xs font-semibold text-[var(--accent)]">
              <img
                src="/icon.svg"
                alt=""
                aria-hidden="true"
                className="w-3.5 h-3.5 shrink-0"
              />
              <span className="truncate">{APP_TITLE}</span>
            </span>
            <span className="text-[0.625rem] leading-tight text-[var(--text-muted)] truncate max-w-full">
              {activeWorkspace?.name ?? "Workspace"}
            </span>
          </>
        )}
      </button>

      {/* Trailing: Right Tab Drawer trigger (Chrome-style tab counter, remains visible when locked) */}
      <button
        type="button"
        onClick={() => openModal("mobileTabDrawer")}
        aria-label={
          isWorkspaceLocked
            ? "Open tabs drawer (locked)"
            : `Open tabs drawer (${tabs.length})`
        }
        aria-expanded={isTabsOpen}
        className="w-10 h-9 rounded-md flex items-center justify-center text-[var(--text-main)] hover:bg-[var(--bg-tab-hover)] active:bg-[var(--bg-tab-hover)] transition-colors shrink-0 cursor-pointer"
      >
        {isWorkspaceLocked ? (
          <Lock className="w-4 h-4 text-[var(--status-warning-text)] shrink-0" />
        ) : (
          <span
            aria-hidden="true"
            className="w-5 h-5 rounded-[5px] border-[1.75px] border-current flex items-center justify-center font-mono font-bold leading-none tabular-nums text-[0.625rem]"
          >
            {tabs.length > 99 ? "99+" : tabs.length}
          </span>
        )}
      </button>
    </header>
  );
};
