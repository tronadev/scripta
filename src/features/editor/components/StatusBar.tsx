import React, { useMemo } from "react";
import { useEditorStore } from "../../tabs/store";
import { useLocalSaveStatus } from "../../tabs/slices/sessionSaveStatus";
import { useWorkspaceStore } from "../../workspace/store/workspaceStore";
import { useIsWorkspaceLocked } from "../../workspace/hooks/useWorkspaceVault";
import { workspaceCoordinator } from "../../../app/coordinators/workspaceCoordinator";
import { useSyncRuntimeStore } from "../../storage/store/syncRuntimeStore";
import { useSettingsStore } from "../../settings/store/settingsStore";
import { useUiStore } from "../../../app/store/uiStore";
import { formatByteSize } from "../../../core/utils/fileDetection";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Cloud,
  CloudOff,
  LockOpen,
  RefreshCw,
} from "lucide-react";
import { DropdownMenu } from "../../../shared/components/DropdownMenu";
import { COMMON_ENCODINGS } from "../../../core/utils/encodingUtils";

export const StatusBar: React.FC = () => {
  const tabs = useEditorStore((s) => s.tabs);
  const activeTabId = useEditorStore((s) => s.activeTabId);
  const activeTab = tabs.find((t) => t.id === activeTabId);
  const cursorPos = useEditorStore((s) => s.activeCursorPos);
  const setEncodingForActiveTab = useEditorStore((s) => s.setEncodingForActiveTab);
  const convertEncodingForActiveTab = useEditorStore((s) => s.convertEncodingForActiveTab);

  const activeWorkspace = useWorkspaceStore((s) =>
    s.workspaces.find((w) => w.id === s.activeWorkspaceId),
  );
  const isLocked = useIsWorkspaceLocked(activeWorkspace?.id);
  const autoSyncEnabled = useSettingsStore(
    (s) => s.settings.cloudAutoSyncEnabled ?? false,
  );
  const syncRuntime = useSyncRuntimeStore((s) =>
    activeWorkspace ? s.byWorkspace[activeWorkspace.id] : undefined,
  );
  const localSave = useLocalSaveStatus();
  const openModal = useUiStore((s) => s.openModal);

  const byteSize = useMemo(
    () => new Blob([activeTab?.content || ""]).size,
    [activeTab?.content],
  );

  if (!activeTab) return null;

  const isEncryptedUnlocked = Boolean(activeWorkspace?.vault) && !isLocked;
  const showCloudIndicator =
    Boolean(activeWorkspace?.lastSyncedAt) ||
    autoSyncEnabled ||
    Boolean(syncRuntime && syncRuntime.phase !== "idle");

  const linesCount =
    cursorPos.linesCount ??
    (activeTab.content ? activeTab.content.split("\n").length : 1);
  const charsCount =
    cursorPos.charsCount ?? (activeTab.content?.length || 0);

  return (
    <div className="h-6 bg-[var(--bg-statusbar)] border-t border-[var(--border-color)] px-3 flex items-center justify-between text-[0.6875rem] text-[var(--text-muted)] select-none shrink-0 font-mono">
      {/* Trái: Vị trí con trỏ và kích thước văn bản */}
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2">
          <span>
            Ln{" "}
            <strong className="text-[var(--text-main)]">
              {cursorPos.line}
            </strong>
            , Col{" "}
            <strong className="text-[var(--text-main)]">{cursorPos.col}</strong>
          </span>
          {cursorPos.selectedChars > 0 && (
            <span className="text-[var(--accent-yellow)] font-medium">
              (Sel {cursorPos.selectedChars})
            </span>
          )}
        </div>

        <div className="h-3 w-[1px] bg-[var(--border-color)]" />

        <div className="hidden sm:flex items-center gap-3">
          <span>
            Lines{" "}
            <strong className="text-[var(--text-main)]">{linesCount}</strong>
          </span>
          <span>
            Length{" "}
            <strong className="text-[var(--text-main)]">
              {charsCount.toLocaleString()}
            </strong>
          </span>
          <span>
            Size{" "}
            <strong className="text-[var(--text-main)]">
              {formatByteSize(byteSize)}
            </strong>
          </span>
        </div>
      </div>

      {/* Phải: Vault Lock, Cloud Sync, Encoding, Line Endings, Save Status & Language */}
      <div className="flex items-center gap-3">
        {isEncryptedUnlocked && activeWorkspace && (
          <>
            <button
              type="button"
              onClick={() =>
                void workspaceCoordinator.lockWorkspace(activeWorkspace.id)
              }
              className="flex items-center gap-1 text-[var(--accent)] hover:opacity-80 cursor-pointer"
              title="Lock Encrypted Workspace"
            >
              <LockOpen className="w-3 h-3" />
              <span className="hidden lg:inline">Lock</span>
            </button>
            <div className="h-3 w-[1px] bg-[var(--border-color)]" />
          </>
        )}

        {showCloudIndicator && (
          <>
            <button
              type="button"
              onClick={() => openModal("cloudSync")}
              className="flex items-center gap-1 hover:text-[var(--text-highlight)] transition-colors cursor-pointer"
              title={
                syncRuntime?.lastError ||
                `Cloud Sync: ${syncRuntime?.phase ?? "synced"} (click to manage)`
              }
            >
              {syncRuntime?.phase === "syncing" ? (
                <RefreshCw className="w-3 h-3 animate-spin text-[var(--accent-blue)]" />
              ) : syncRuntime?.phase === "conflict" ? (
                <AlertTriangle className="w-3 h-3 text-[var(--status-warning-text)]" />
              ) : syncRuntime?.phase === "offline" ||
                syncRuntime?.phase === "auth-expired" ? (
                <CloudOff className="w-3 h-3 text-[var(--status-danger-text)]" />
              ) : syncRuntime?.phase === "error" ? (
                <AlertCircle className="w-3 h-3 text-[var(--status-danger-text)]" />
              ) : syncRuntime?.phase === "dirty" ? (
                <Cloud className="w-3 h-3 text-[var(--accent-yellow)]" />
              ) : (
                <Cloud className="w-3 h-3 text-[var(--accent)]" />
              )}
              <span className="hidden lg:inline">
                {syncRuntime?.phase === "syncing"
                  ? "Syncing"
                  : syncRuntime?.phase === "conflict"
                    ? "Conflict"
                    : syncRuntime?.phase === "dirty"
                      ? "Pending"
                      : syncRuntime?.phase === "offline"
                        ? "Offline"
                        : syncRuntime?.phase === "auth-expired"
                          ? "Reconnect"
                          : syncRuntime?.phase === "paused-locked"
                            ? "Locked"
                            : "Synced"}
              </span>
            </button>
            <div className="h-3 w-[1px] bg-[var(--border-color)]" />
          </>
        )}

        {localSave.phase !== "idle" && (
          <>
            <span
              className="flex items-center gap-1 text-[var(--text-muted)]"
              title={
                localSave.phase === "saving"
                  ? "Auto-saving session to browser storage..."
                  : localSave.lastSavedAt
                    ? `Session auto-saved to browser storage at ${new Date(localSave.lastSavedAt).toLocaleTimeString()}`
                    : "Session auto-saved to browser storage"
              }
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  localSave.phase === "saving"
                    ? "bg-[var(--accent-yellow)] animate-pulse"
                    : "bg-[var(--accent)]"
                }`}
              />
              <span className="hidden xl:inline">
                {localSave.phase === "saving" ? "Caching..." : "Cached"}
              </span>
            </span>
            <div className="h-3 w-[1px] bg-[var(--border-color)]" />
          </>
        )}

        {/* Status indicator */}
        <div className="flex items-center gap-1">
          {activeTab.isModified ? (
            <span className="flex items-center gap-1 text-[var(--accent-red)]">
              <AlertCircle className="w-3 h-3" />
              <span className="hidden md:inline">Modified</span>
            </span>
          ) : (
            <span className="flex items-center gap-1 text-[var(--accent)]">
              <CheckCircle2 className="w-3 h-3" />
              <span className="hidden md:inline">Saved</span>
            </span>
          )}
        </div>

        <div className="h-3 w-[1px] bg-[var(--border-color)]" />

        <span>
          {activeTab.lineEnding === "CRLF" ? "Windows (CRLF)" : "Unix (LF)"}
        </span>

        <div className="h-3 w-[1px] bg-[var(--border-color)]" />

        <DropdownMenu
          align="right"
          alignGutter
          trigger={
            <span
              className="cursor-pointer hover:text-[var(--text-highlight)] hover:underline decoration-dotted transition-colors"
              title="Click to change encoding"
            >
              {activeTab.encoding || "UTF-8"}
            </span>
          }
        >
          {COMMON_ENCODINGS.map((enc) => (
            <DropdownMenu.Item
              key={enc.id}
              label={enc.label}
              checked={activeTab.encoding === enc.id}
              onSelect={() => setEncodingForActiveTab(enc.id)}
            />
          ))}
          <DropdownMenu.Separator />
          {COMMON_ENCODINGS.map((enc) => (
            <DropdownMenu.Item
              key={`convert-${enc.id}`}
              label={`Convert to ${enc.label}`}
              onSelect={() => convertEncodingForActiveTab(enc.id)}
            />
          ))}
        </DropdownMenu>

        <div className="h-3 w-[1px] bg-[var(--border-color)]" />

        <span className="text-[var(--accent-blue)] uppercase font-semibold">
          {activeTab.language}
        </span>
      </div>
    </div>
  );
};
