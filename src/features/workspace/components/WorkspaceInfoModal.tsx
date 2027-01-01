import React, { useState } from "react";
import { createPortal } from "react-dom";
import {
  X,
  Folder,
  FolderOpen,
  FolderX,
  Cloud,
  CloudOff,
  Edit3,
  Check,
  Layers,
  Calendar,
  Clock,
  RefreshCw,
  HardDrive,
  Save,
  FolderDown,
  Link2Off,
  FileText,
  AlignLeft,
  Tag,
  Pin,
  Lock,
} from "lucide-react";
import { useWorkspaceStore } from "../store/workspaceStore";
import { useEditorStore } from "../../tabs/store";
import { workspaceFolderService } from "../services/workspaceFolderService";
import { dialog } from "../../../shared/dialog/dialogStore";
import type { WorkspaceSession } from "../../../core/types/workspace.types";
import { formatDateTime } from "../../../core/utils/dateUtils";
import { formatLanguageDisplayName } from "../../../core/utils/fileDetection";
import { ModalWrapper } from "../../../shared/components/ModalWrapper";
import { WorkspaceVaultSection } from "./WorkspaceVaultSection";

export interface WorkspaceInfoModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenCloudSync: () => void;
}

export const WorkspaceInfoModal: React.FC<WorkspaceInfoModalProps> = ({
  isOpen,
  onClose,
  onOpenCloudSync,
}) => {
  const workspaces = useWorkspaceStore((s) => s.workspaces);
  const activeWorkspaceId = useWorkspaceStore((s) => s.activeWorkspaceId);

  const workspace =
    workspaces.find((w) => w.id === activeWorkspaceId) || workspaces[0];

  if (!isOpen || !workspace) return null;

  // Re-key on workspace.id so the inner component re-mounts (and resets state)
  // whenever the user switches workspaces while the modal is open.
  return createPortal(
    <WorkspaceInfoContent
      key={workspace.id}
      workspace={workspace}
      onClose={onClose}
      onOpenCloudSync={onOpenCloudSync}
    />,
    document.body,
  );
};

interface WorkspaceInfoContentProps {
  workspace: WorkspaceSession;
  onClose: () => void;
  onOpenCloudSync: () => void;
}

const WorkspaceInfoContent: React.FC<WorkspaceInfoContentProps> = ({
  workspace,
  onClose,
  onOpenCloudSync,
}) => {
  const updateWorkspaceInfo = useWorkspaceStore((s) => s.updateWorkspaceInfo);

  const [isEditingName, setIsEditingName] = useState(false);
  const [editedName, setEditedName] = useState(workspace.name);
  const [isEditingDesc, setIsEditingDesc] = useState(false);
  const [editedDesc, setEditedDesc] = useState(workspace.description ?? "");
  const [isSavingFolder, setIsSavingFolder] = useState(false);
  const [isUnlinking, setIsUnlinking] = useState(false);

  const isLinked = Boolean(workspace.folderLinkedAt && workspace.folderName);
  const isFSASupported = workspaceFolderService.isFSASupported();

  // Compute duplicate tab name counters so users can distinguish identical names
  const nameCounts = new Map<string, number>();
  for (const t of workspace.tabs) {
    nameCounts.set(t.name, (nameCounts.get(t.name) ?? 0) + 1);
  }
  const seenCounts = new Map<string, number>();

  const handleSaveName = async () => {
    const trimmed = editedName.trim();
    if (trimmed && trimmed !== workspace.name) {
      await updateWorkspaceInfo(workspace.id, { name: trimmed });
    }
    setIsEditingName(false);
  };

  const handleSaveDesc = async () => {
    if (editedDesc !== (workspace.description ?? "")) {
      await updateWorkspaceInfo(workspace.id, { description: editedDesc });
    }
    setIsEditingDesc(false);
  };

  const handleSaveToFolder = async () => {
    setIsSavingFolder(true);
    try {
      if (isLinked) {
        const result = await workspaceFolderService.saveWorkspace(workspace.id);
        if (result === "no-folder") {
          await workspaceFolderService.saveWorkspaceToFolder(workspace);
        } else if (result === "permission-denied") {
          await dialog.alert({
            title: "Permission Denied",
            message:
              "Scripta was denied write access to the linked folder. Please try again or re-link the folder.",
            variant: "warning",
          });
        } else if (result === "zip-fallback") {
          // ZIP was already downloaded by the service — nothing extra needed
        }
      } else {
        await workspaceFolderService.saveWorkspaceToFolder(workspace);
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
    } finally {
      setIsSavingFolder(false);
    }
  };

  const handleLinkFolder = async () => {
    const success = await workspaceFolderService.linkFolderToWorkspace(
      workspace.id,
    );
    if (!success && !isFSASupported) {
      await dialog.alert({
        title: "Not Supported",
        message:
          "Linking a local folder requires a Chromium-based browser (Chrome, Edge). Please use Save Workspace as Folder to export a ZIP instead.",
        variant: "info",
      });
    }
  };

  const handleUnlinkFolder = async () => {
    const confirmed = await dialog.confirm({
      title: "Unlink Folder",
      message: `Unlink folder "${workspace.folderName}" from workspace "${workspace.name}"?\n\nFiles on disk will not be deleted. You can re-link at any time.`,
      confirmText: "Unlink",
      cancelText: "Cancel",
      variant: "warning",
    });
    if (!confirmed) return;
    setIsUnlinking(true);
    try {
      await workspaceFolderService.unlinkFolder(workspace.id);
    } finally {
      setIsUnlinking(false);
    }
  };

  return (
    <ModalWrapper
      isOpen={true}
      onClose={onClose}
      maxWidthClass="max-w-lg"
      containerHeightClass="h-auto max-h-[85vh]"
      icon={<Layers className="w-4 h-4" />}
      title="Workspace Information"
      footer={
        <div className="flex items-center gap-2 w-full">
          <button
            type="button"
            onClick={() => void handleSaveToFolder()}
            disabled={isSavingFolder}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs rounded bg-[var(--accent)] text-[var(--text-on-accent)] hover:opacity-90 transition-opacity font-medium disabled:opacity-50 cursor-pointer"
          >
            {isSavingFolder ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            ) : isLinked ? (
              <Save className="w-3.5 h-3.5" />
            ) : isFSASupported ? (
              <FolderDown className="w-3.5 h-3.5" />
            ) : (
              <HardDrive className="w-3.5 h-3.5" />
            )}
            {isLinked
              ? "Save to Folder"
              : isFSASupported
                ? "Save as Folder..."
                : "Download as ZIP"}
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenCloudSync();
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs rounded border border-[var(--border-color)] hover:bg-[var(--bg-tab-hover)] text-[var(--text-main)] transition-colors cursor-pointer"
          >
            {workspace.lastSyncedAt ? (
              <Cloud className="w-3.5 h-3.5 text-[var(--accent-blue)]" />
            ) : (
              <CloudOff className="w-3.5 h-3.5 text-[var(--text-muted)]" />
            )}
            Cloud Sync...
          </button>

          <div className="flex-1" />
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 text-xs rounded border border-[var(--border-color)] hover:bg-[var(--bg-tab-hover)] text-[var(--text-main)] transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      }
    >
      {/* Body — uses --bg-modal-pane for crisp layered contrast in Light mode */}
      <div className="p-5 space-y-4 bg-[var(--bg-modal-pane)]">
          {/* Name */}
          <div className="space-y-1">
            <label className="text-[0.625rem] uppercase tracking-wider font-semibold text-[var(--text-muted)] flex items-center gap-1">
              <Tag className="w-3 h-3" />
              Name
            </label>
            {isEditingName ? (
              <div className="flex items-center gap-2">
                <input
                  autoFocus
                  value={editedName}
                  onChange={(e) => setEditedName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") void handleSaveName();
                    if (e.key === "Escape") {
                      setEditedName(workspace.name);
                      setIsEditingName(false);
                    }
                  }}
                  className="flex-1 px-3 py-1.5 text-sm bg-[var(--bg-editor)] border border-[var(--accent)] rounded-lg text-[var(--text-main)] outline-none"
                />
                <button
                  type="button"
                  onClick={() => void handleSaveName()}
                  className="p-1.5 rounded-lg bg-[var(--accent)] text-[var(--text-on-accent)] hover:opacity-90 transition-opacity cursor-pointer"
                  title="Save name (Enter)"
                  aria-label="Save name"
                >
                  <Check className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditedName(workspace.name);
                    setIsEditingName(false);
                  }}
                  className="p-1.5 rounded-lg border border-[var(--border-color)] hover:bg-[var(--bg-tab-hover)] text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors cursor-pointer"
                  title="Cancel (Esc)"
                  aria-label="Cancel editing name"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2 group">
                <span className="text-sm font-semibold text-[var(--text-highlight)] flex-1">
                  {workspace.name}
                </span>
                <button
                  type="button"
                  onClick={() => setIsEditingName(true)}
                  className="p-1 rounded hover:bg-[var(--bg-tab-hover)] text-[var(--text-muted)] transition-all cursor-pointer"
                  title="Edit name"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* Description */}
          <div className="space-y-1">
            <label className="text-[0.625rem] uppercase tracking-wider font-semibold text-[var(--text-muted)] flex items-center gap-1">
              <AlignLeft className="w-3 h-3" />
              Description
            </label>
            {isEditingDesc ? (
              <div className="space-y-2">
                <textarea
                  autoFocus
                  rows={2}
                  value={editedDesc}
                  onChange={(e) => setEditedDesc(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") {
                      setEditedDesc(workspace.description ?? "");
                      setIsEditingDesc(false);
                    }
                  }}
                  placeholder="Add a description..."
                  className="w-full px-3 py-2 text-sm bg-[var(--bg-editor)] border border-[var(--accent)] rounded-lg text-[var(--text-main)] outline-none resize-none"
                />
                <div className="flex gap-2 justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setEditedDesc(workspace.description ?? "");
                      setIsEditingDesc(false);
                    }}
                    className="px-3 py-1 text-xs rounded-lg border border-[var(--border-color)] hover:bg-[var(--bg-tab-hover)] text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSaveDesc()}
                    className="px-3 py-1 text-xs rounded-lg bg-[var(--accent)] text-[var(--text-on-accent)] font-medium hover:opacity-90 transition-opacity cursor-pointer"
                  >
                    Save
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-start gap-2 group">
                <p className="text-sm text-[var(--text-main)] flex-1 min-h-[1.5rem]">
                  {workspace.description || (
                    <span className="text-[var(--text-muted)] italic">
                      No description
                    </span>
                  )}
                </p>
                <button
                  type="button"
                  onClick={() => setIsEditingDesc(true)}
                  className="p-1 mt-0.5 rounded hover:bg-[var(--bg-tab-hover)] text-[var(--text-muted)] transition-all shrink-0 cursor-pointer"
                  title="Edit description"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* Tabs list */}
          <div className="space-y-1">
            <label className="text-[0.625rem] uppercase tracking-wider font-semibold text-[var(--text-muted)] flex items-center gap-1">
              <FileText className="w-3 h-3" />
              Tabs ({workspace.tabs.length})
            </label>
            <div className="relative rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] overflow-hidden">
              <div className="max-h-28 overflow-y-auto divide-y divide-[var(--border-subtle)]">
                {workspace.tabs.length === 0 ? (
                  <div className="px-3 py-2 text-xs text-[var(--text-muted)] italic">
                    No tabs in this workspace
                  </div>
                ) : (
                  workspace.tabs.map((tab) => {
                    const isDuplicate = (nameCounts.get(tab.name) ?? 0) > 1;
                    const dupIndex = (seenCounts.get(tab.name) ?? 0) + 1;
                    seenCounts.set(tab.name, dupIndex);
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => {
                          useEditorStore.getState().setActiveTab(tab.id);
                          onClose();
                        }}
                        className="w-full flex items-center justify-between px-3 py-1.5 text-xs hover:bg-[var(--bg-tab-hover)] transition-colors text-left cursor-pointer"
                        title={`Switch to ${tab.name}${isDuplicate ? ` (#${dupIndex})` : ""}`}
                      >
                        <span className="font-mono truncate max-w-[68%] text-[var(--text-main)]">
                          {tab.isModified && (
                            <span
                              className="text-[var(--accent-red)] font-bold mr-1"
                              title="Unsaved changes"
                            >
                              *
                            </span>
                          )}
                          {tab.name}
                          {isDuplicate && (
                            <span className="ml-1.5 text-[0.625rem] font-sans text-[var(--text-muted)]">
                              #{dupIndex}
                            </span>
                          )}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="px-1.5 py-0.5 rounded text-[0.625rem] bg-[var(--bg-surface)] text-[var(--text-muted)]">
                            {formatLanguageDisplayName(tab.language)}
                          </span>
                          {tab.isPinned && (
                            <Pin className="w-3 h-3 text-[var(--accent-yellow)]" />
                          )}
                          {tab.isLocked && (
                            <Lock className="w-3 h-3 text-[var(--status-warning-text)]" />
                          )}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
              {workspace.tabs.length > 3 && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-4 bg-gradient-to-t from-[var(--bg-app)] to-transparent"
                />
              )}
            </div>
          </div>

          {/* Vault Encryption Section */}
          <WorkspaceVaultSection workspace={workspace} />

          {/* Linked Folder */}
          <div className="space-y-1">
            <label className="text-[0.625rem] uppercase tracking-wider font-semibold text-[var(--text-muted)] flex items-center gap-1">
              <Folder className="w-3 h-3" />
              Linked Folder
            </label>
            <div className="flex items-center gap-3 p-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)]">
              {isLinked ? (
                <>
                  <FolderOpen className="w-4 h-4 text-[var(--accent-yellow)] shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-[var(--text-main)] truncate">
                      {workspace.folderName}
                    </p>
                    <p className="text-[0.625rem] text-[var(--text-muted)]">
                      Linked{" "}
                      {workspace.folderLinkedAt
                        ? formatDateTime(workspace.folderLinkedAt)
                        : ""}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleUnlinkFolder()}
                    disabled={isUnlinking}
                    style={{
                      backgroundColor: "var(--status-danger-bg)",
                      borderColor: "var(--status-danger-border)",
                      color: "var(--status-danger-text)",
                    }}
                    className="flex items-center gap-1 px-2 py-1 text-[0.625rem] rounded border hover:opacity-90 transition-opacity shrink-0 cursor-pointer"
                    title="Unlink folder"
                  >
                    {isUnlinking ? (
                      <RefreshCw className="w-3 h-3 animate-spin" />
                    ) : (
                      <Link2Off className="w-3 h-3" />
                    )}
                    Unlink
                  </button>
                </>
              ) : (
                <>
                  <FolderX className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                  <div className="flex-1 min-w-0">
                    <span className="text-sm text-[var(--text-muted)] italic block">
                      Not linked to a folder
                    </span>
                    {!isFSASupported && (
                      <span className="text-[0.625rem] text-[var(--text-subtle)] block mt-0.5">
                        Folder linking requires a Chromium browser
                      </span>
                    )}
                  </div>
                  {isFSASupported && (
                    <button
                      type="button"
                      onClick={() => void handleLinkFolder()}
                      className="flex items-center gap-1 px-2 py-1 text-[0.625rem] rounded-lg hover:bg-[var(--accent)]/10 text-[var(--accent)] border border-[var(--accent)]/20 transition-colors shrink-0 cursor-pointer"
                    >
                      <Folder className="w-3 h-3" />
                      Link...
                    </button>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Timestamps */}
          <div
            className={`grid gap-3 ${
              workspace.lastSyncedAt
                ? "grid-cols-2 sm:grid-cols-3"
                : "grid-cols-2"
            }`}
          >
            <div className="space-y-0.5">
              <label className="text-[0.625rem] uppercase tracking-wider font-semibold text-[var(--text-muted)] flex items-center gap-1">
                <Calendar className="w-3 h-3" />
                Created
              </label>
              <p className="text-xs text-[var(--text-main)]">
                {formatDateTime(workspace.createdAt)}
              </p>
            </div>
            <div className="space-y-0.5">
              <label className="text-[0.625rem] uppercase tracking-wider font-semibold text-[var(--text-muted)] flex items-center gap-1">
                <Clock className="w-3 h-3" />
                Last Modified
              </label>
              <p className="text-xs text-[var(--text-main)]">
                {formatDateTime(workspace.updatedAt)}
              </p>
            </div>
            {workspace.lastSyncedAt && (
              <div className="col-span-2 sm:col-span-1 space-y-0.5">
                <label className="text-[0.625rem] uppercase tracking-wider font-semibold text-[var(--text-muted)] flex items-center gap-1">
                  <Cloud className="w-3 h-3 text-[var(--accent-blue)]" />
                  Last Cloud Sync
                </label>
                <p className="text-xs text-[var(--text-main)]">
                  {formatDateTime(workspace.lastSyncedAt)}
                  {workspace.lastSyncedProvider && (
                    <span className="block text-[0.625rem] text-[var(--accent-blue)]">
                      via{" "}
                      {workspace.lastSyncedProvider === "dropbox"
                        ? "Dropbox"
                        : "GitHub"}
                    </span>
                  )}
                </p>
              </div>
            )}
          </div>
        </div>
    </ModalWrapper>
  );
};
