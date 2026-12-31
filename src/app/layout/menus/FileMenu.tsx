import React from "react";
import {
  Bookmark,
  Clock,
  FileDown,
  FileText,
  Folder,
  FolderGit2,
  FolderSymlink,
  Info,
  Lock,
  Pin,
  PinOff,
  Trash2,
  Unlock,
} from "lucide-react";
import { useEditorStore } from "../../../features/tabs/store";
import { useIsWorkspaceLocked } from "../../../features/workspace/hooks/useWorkspaceVault";
import { useWorkspaceStore } from "../../../features/workspace/store/workspaceStore";
import { useUiStore } from "../../store/uiStore";
import { workspaceCoordinator } from "../../coordinators/workspaceCoordinator";
import { WorkspaceMenuItems } from "../../../features/workspace/components/WorkspaceMenuItems";
import { WorkspaceFolderSyncMenuItems } from "../../../features/workspace/components/WorkspaceFolderSyncMenuItems";
import { BookmarkMenuItems } from "../../../features/editor/components/BookmarkMenuItems";
import {
  canUseSaveFilePicker,
  isFileSystemAccessSupported,
} from "../../../features/file-system/data/fileSystemApi";
import { RenameTabMenuItem } from "../../../features/tabs/components/RenameTabMenuItem";
import { DropdownMenu } from "../../../shared/components/DropdownMenu";
import type { useEditorCommands } from "../../../features/editor/hooks/useEditorCommands";

export interface FileMenuItemsProps {
  editorCmds: ReturnType<typeof useEditorCommands>;
  /** When false, omits top-level Workspace / Folder & Cloud Sync submenus (e.g. when already shown in the Mobile Navigation Drawer). */
  includeWorkspaceSubmenus?: boolean;
}

export const FileMenuItems: React.FC<FileMenuItemsProps> = ({
  editorCmds,
  includeWorkspaceSubmenus = true,
}) => {
  const openModal = useUiStore((s) => s.openModal);
  const createTab = useEditorStore((s) => s.createTab);
  const openFileAction = useEditorStore((s) => s.openFileAction);
  const recentFiles = useEditorStore((s) => s.recentFiles);
  const closedFilesStack = useEditorStore((s) => s.closedFilesStack);
  const reopenClosedFile = useEditorStore((s) => s.reopenClosedFile);
  const openRecentFile = useEditorStore((s) => s.openRecentFile);
  const clearRecentFiles = useEditorStore((s) => s.clearRecentFiles);
  const saveCurrentTab = useEditorStore((s) => s.saveCurrentTab);
  const saveCurrentTabAs = useEditorStore((s) => s.saveCurrentTabAs);
  const isSaveFilePickerSupported = canUseSaveFilePicker();
  const closeTab = useEditorStore((s) => s.closeTab);
  const closeOtherTabs = useEditorStore((s) => s.closeOtherTabs);
  const closeToRightTabs = useEditorStore((s) => s.closeToRightTabs);
  const closeSavedTabs = useEditorStore((s) => s.closeSavedTabs);
  const closeAllTabsWithPrompt = useEditorStore(
    (s) => s.closeAllTabsWithPrompt,
  );
  const togglePinTab = useEditorStore((s) => s.togglePinTab);
  const toggleLockTab = useEditorStore((s) => s.toggleLockTab);
  const activeTab = useEditorStore((s) =>
    s.tabs.find((t) => t.id === s.activeTabId),
  );
  const workspaces = useWorkspaceStore((s) => s.workspaces);
  const activeWorkspaceId = useWorkspaceStore((s) => s.activeWorkspaceId);
  const isWorkspaceLocked = useIsWorkspaceLocked(activeWorkspaceId);
  const otherWorkspaces = workspaces.filter((w) => w.id !== activeWorkspaceId);

  return (
    <>
      <DropdownMenu.Item
        label="New"
        commandId="file.new"
        disabled={isWorkspaceLocked}
        onSelect={() => createTab()}
      />
      <DropdownMenu.Item
        label="Open..."
        commandId="file.open"
        disabled={isWorkspaceLocked}
        onSelect={() => void openFileAction()}
      />
      {/* @TODO: Revisit hiding Open Recent once more browsers (e.g. Firefox,
          Safari) support the native File System Access API (`showOpenFilePicker`)
          and persisted file handles, or decouple Reopen Closed File from handles. */}
      {isFileSystemAccessSupported && (
        <DropdownMenu.Sub
          label="Open Recent"
          icon={<Clock className="w-3.5 h-3.5" />}
        >
          <DropdownMenu.Item
            label="Reopen Closed File"
            commandId="file.reopenClosed"
            disabled={closedFilesStack.length === 0}
            onSelect={() => void reopenClosedFile()}
          />
          <DropdownMenu.Separator />
          {recentFiles.length === 0 ? (
            <div className="px-3 py-1.5 text-[0.6875rem] text-[var(--text-subtle)] italic select-none">
              No Recent Files
            </div>
          ) : (
            recentFiles.map((entry) => (
              <DropdownMenu.Item
                key={entry.name}
                label={entry.name}
                icon={<FileText className="w-3.5 h-3.5" />}
                onSelect={() => void openRecentFile(entry)}
              />
            ))
          )}
          <DropdownMenu.Separator />
          <DropdownMenu.Item
            label="Clear Recently Opened"
            icon={<Trash2 className="w-3.5 h-3.5" />}
            disabled={recentFiles.length === 0}
            danger
            onSelect={() => void clearRecentFiles()}
          />
        </DropdownMenu.Sub>
      )}
      {/* @TODO: Revisit the single Download File fallback once more browsers
          (e.g. Firefox, Safari) support the native File System Access API
          (`showSaveFilePicker`). */}
      {isSaveFilePickerSupported ? (
        <>
          <DropdownMenu.Item
            label="Save"
            commandId="file.save"
            onSelect={() => void saveCurrentTab()}
          />
          <DropdownMenu.Item
            label="Save As..."
            commandId="file.saveAs"
            onSelect={() => void saveCurrentTabAs()}
          />
        </>
      ) : (
        <DropdownMenu.Item
          label="Download File"
          icon={<FileDown className="w-3.5 h-3.5 text-[var(--accent-blue)]" />}
          commandId="file.save"
          onSelect={() => void saveCurrentTab()}
        />
      )}
      <DropdownMenu.Separator />

      {activeTab && (
        <DropdownMenu.Item
          label="Tab Information..."
          commandId="file.tabInfo"
          icon={<Info className="w-3.5 h-3.5 text-[var(--accent-blue)]" />}
          onSelect={() => openModal("tabInfo")}
        />
      )}

      <DropdownMenu.Separator />

      {activeTab && (
        <DropdownMenu.Item
          label={activeTab.isPinned ? "Unpin Tab" : "Pin Tab"}
          icon={
            activeTab.isPinned ? (
              <PinOff className="w-3.5 h-3.5 text-[var(--accent-yellow)]" />
            ) : (
              <Pin className="w-3.5 h-3.5 text-[var(--accent)]" />
            )
          }
          onSelect={() => togglePinTab(activeTab.id)}
        />
      )}

      {activeTab && (
        <DropdownMenu.Item
          label={
            activeTab.isLocked
              ? "Unlock File (Allow Edit)"
              : "Lock File (Read-Only)"
          }
          icon={
            activeTab.isLocked ? (
              <Unlock className="w-3.5 h-3.5 text-[var(--accent-blue)]" />
            ) : (
              <Lock className="w-3.5 h-3.5 text-[var(--status-warning-text)]" />
            )
          }
          onSelect={() => toggleLockTab(activeTab.id)}
        />
      )}

      {activeTab && <RenameTabMenuItem tab={activeTab} label="Rename..." />}

      {activeTab && (
        <DropdownMenu.Sub
          label="Move File to Workspace"
          icon={
            <FolderSymlink className="w-3.5 h-3.5 text-[var(--accent-purple)]" />
          }
        >
          {otherWorkspaces.length === 0 ? (
            <div className="px-3 py-1.5 text-[0.6875rem] text-[var(--text-muted)] italic">
              No other workspaces
            </div>
          ) : (
            otherWorkspaces.map((ws) => (
              <DropdownMenu.Item
                key={ws.id}
                label={ws.name}
                onSelect={() =>
                  void workspaceCoordinator.moveTabToWorkspace(
                    activeTab.id,
                    ws.id,
                  )
                }
              />
            ))
          )}
        </DropdownMenu.Sub>
      )}

      {activeTab && activeTab.previewType !== "image" && (
        <DropdownMenu.Sub
          label="Line Bookmarks"
          icon={<Bookmark className="w-3.5 h-3.5 text-[var(--accent)]" />}
        >
          <BookmarkMenuItems controller={editorCmds} />
        </DropdownMenu.Sub>
      )}

      {includeWorkspaceSubmenus && (
        <>
          <DropdownMenu.Separator />

          <DropdownMenu.Sub
            label="Workspace"
            icon={<Folder className="w-3.5 h-3.5 text-[var(--accent-yellow)]" />}
            alignGutter
          >
            <WorkspaceMenuItems />
          </DropdownMenu.Sub>

          <DropdownMenu.Sub
            label="Folder & Cloud Sync"
            icon={<FolderGit2 className="w-3.5 h-3.5 text-[var(--accent-blue)]" />}
            alignGutter
          >
            <WorkspaceFolderSyncMenuItems />
          </DropdownMenu.Sub>
        </>
      )}

      <DropdownMenu.Separator />

      {activeTab && (
        <DropdownMenu.Item
          label="Close"
          commandId="file.closeTab"
          onSelect={() => closeTab(activeTab.id)}
        />
      )}
      {activeTab && (
        <DropdownMenu.Item
          label="Close Others"
          onSelect={() => void closeOtherTabs(activeTab.id)}
        />
      )}
      {activeTab && (
        <DropdownMenu.Item
          label="Close to the Right"
          onSelect={() => void closeToRightTabs(activeTab.id)}
        />
      )}
      <DropdownMenu.Item
        label="Close Saved"
        onSelect={() => closeSavedTabs()}
      />
      <DropdownMenu.Item
        label="Close All"
        commandId="file.closeAll"
        onSelect={() => void closeAllTabsWithPrompt()}
      />
    </>
  );
};

interface FileMenuProps {
  triggerClass: string;
  editorCmds: ReturnType<typeof useEditorCommands>;
}

export const FileMenu: React.FC<FileMenuProps> = ({
  triggerClass,
  editorCmds,
}) => (
  <DropdownMenu
    mobilePresentation="sheet"
    mobileTitle="File"
    trigger={<span className={triggerClass}>File</span>}
    alignGutter
  >
    <FileMenuItems editorCmds={editorCmds} />
  </DropdownMenu>
);
