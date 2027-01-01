import React from "react";
import {
  Pin,
  PinOff,
  Lock,
  Unlock,
  Columns2,
  FolderSymlink,
  Info,
  X,
  XCircle,
  ArrowRightToLine,
  FileCheck2,
  Trash2,
  Layers,
  Plus,
  Ungroup,
} from "lucide-react";
import { useEditorStore } from "../store";
import { useSplitEditorStore } from "../../editor/store/splitEditorStore";
import { useWorkspaceStore } from "../../workspace/store/workspaceStore";
import { useUiStore } from "../../../app/store/uiStore";
import { workspaceCoordinator } from "../../../app/coordinators/workspaceCoordinator";
import type { FileTab } from "../../../core/types/file.types";
import { TAB_GROUP_COLOR_MAP } from "../../../core/constants/tabGroups";
import { ContextMenu } from "../../../shared/components/ContextMenu";
import { dialog } from "../../../shared/dialog/dialogStore";
import { RenameTabMenuItem } from "./RenameTabMenuItem";

export interface TabContextMenuProps {
  tab: FileTab;
  x: number;
  y: number;
  onClose: () => void;
}

export const TabContextMenu: React.FC<TabContextMenuProps> = ({
  tab,
  x,
  y,
  onClose,
}) => {
  const togglePinTab = useEditorStore((s) => s.togglePinTab);
  const toggleLockTab = useEditorStore((s) => s.toggleLockTab);
  const closeTab = useEditorStore((s) => s.closeTab);
  const closeOtherTabs = useEditorStore((s) => s.closeOtherTabs);
  const closeToRightTabs = useEditorStore((s) => s.closeToRightTabs);
  const closeSavedTabs = useEditorStore((s) => s.closeSavedTabs);
  const closeAllTabsWithPrompt = useEditorStore(
    (s) => s.closeAllTabsWithPrompt,
  );
  const tabGroups = useEditorStore((s) => s.tabGroups);
  const createTabGroup = useEditorStore((s) => s.createTabGroup);
  const assignTabToGroup = useEditorStore((s) => s.assignTabToGroup);

  const workspaces = useWorkspaceStore((s) => s.workspaces);
  const activeWorkspaceId = useWorkspaceStore((s) => s.activeWorkspaceId);
  const otherWorkspaces = workspaces.filter((w) => w.id !== activeWorkspaceId);

  return (
    <ContextMenu x={x} y={y} onClose={onClose} mobileTitle={tab.name}>
      {/* 1. Pin / Unpin */}
      <ContextMenu.Item
        label={tab.isPinned ? "Unpin" : "Pin"}
        icon={
          tab.isPinned ? (
            <PinOff className="w-3.5 h-3.5 text-[var(--accent-yellow)]" />
          ) : (
            <Pin className="w-3.5 h-3.5 text-[var(--accent)]" />
          )
        }
        onSelect={() => togglePinTab(tab.id)}
      />

      {/* 2. Lock / Unlock */}
      <ContextMenu.Item
        label={tab.isLocked ? "Unlock" : "Lock (Read-Only)"}
        icon={
          tab.isLocked ? (
            <Unlock className="w-3.5 h-3.5 text-[var(--accent-blue)]" />
          ) : (
            <Lock className="w-3.5 h-3.5 text-[var(--status-warning-text)]" />
          )
        }
        onSelect={() => toggleLockTab(tab.id)}
      />

      {/* 3. Rename tab */}
      <RenameTabMenuItem tab={tab} />

      {/* 4. Tab Group Submenu */}
      <ContextMenu.Sub
        label="Add to Group"
        icon={<Layers className="w-3.5 h-3.5 text-[var(--accent)]" />}
      >
        <ContextMenu.Item
          label="New Group..."
          icon={<Plus className="w-3.5 h-3.5 text-[var(--accent)]" />}
          onSelect={async () => {
            const name = await dialog.prompt({
              title: "New Tab Group",
              message: "Enter a name for the new tab group",
              initialValue: "Group",
              validate: (value) =>
                value.trim().length === 0 ? "Group name cannot be empty" : null,
            });
            const trimmed = name?.trim();
            if (trimmed) {
              createTabGroup(trimmed, "blue", tab.id);
            }
          }}
        />
        {tabGroups.length > 0 && <ContextMenu.Separator />}
        {tabGroups.map((g) => {
          const isCurrent = tab.groupId === g.id;
          return (
            <ContextMenu.Item
              key={g.id}
              label={isCurrent ? `${g.name} (Current)` : g.name}
              icon={
                <span
                  className="w-2.5 h-2.5 rounded-full inline-block"
                  style={{
                    backgroundColor:
                      TAB_GROUP_COLOR_MAP[g.color] || "var(--accent)",
                  }}
                />
              }
              onSelect={() => assignTabToGroup(tab.id, g.id)}
            />
          );
        })}
      </ContextMenu.Sub>

      {tab.groupId && (
        <ContextMenu.Item
          label="Remove from Group"
          icon={<Ungroup className="w-3.5 h-3.5 text-[var(--text-muted)]" />}
          onSelect={() => assignTabToGroup(tab.id, null)}
        />
      )}

      {/* 5. Open in Split Editor */}
      <ContextMenu.Item
        label="Open in Split Editor"
        icon={<Columns2 className="w-3.5 h-3.5 text-[var(--accent-blue)]" />}
        onSelect={() => {
          useSplitEditorStore.getState().openSplitEditor(tab.id);
        }}
      />

      {/* 6. Move to Workspace Submenu */}
      <ContextMenu.Sub
        label="Move to Workspace"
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
            <ContextMenu.Item
              key={ws.id}
              label={ws.name}
              onSelect={() => {
                void workspaceCoordinator.moveTabToWorkspace(tab.id, ws.id);
              }}
            />
          ))
        )}
      </ContextMenu.Sub>

      {/* 7. Tab Information */}
      <ContextMenu.Item
        label="Tab Information"
        icon={<Info className="w-3.5 h-3.5 text-[var(--accent-blue)]" />}
        commandId="file.tabInfo"
        onSelect={() => {
          useUiStore.getState().openModal("tabInfo", { tabId: tab.id });
        }}
      />

      <ContextMenu.Separator />

      {/* 5. Close Tab */}
      <ContextMenu.Item
        label="Close"
        icon={<X className="w-3.5 h-3.5 text-[var(--accent-red)]" />}
        commandId="file.closeTab"
        onSelect={() => closeTab(tab.id)}
      />

      {/* 6. Close Others */}
      <ContextMenu.Item
        label="Close Others"
        icon={<XCircle className="w-3.5 h-3.5 text-[var(--text-muted)]" />}
        onSelect={() => void closeOtherTabs(tab.id)}
      />

      {/* 7. Close to the Right */}
      <ContextMenu.Item
        label="Close to the Right"
        icon={
          <ArrowRightToLine className="w-3.5 h-3.5 text-[var(--text-muted)]" />
        }
        onSelect={() => void closeToRightTabs(tab.id)}
      />

      {/* 8. Close Saved */}
      <ContextMenu.Item
        label="Close Saved"
        icon={<FileCheck2 className="w-3.5 h-3.5 text-[var(--text-muted)]" />}
        onSelect={() => closeSavedTabs()}
      />

      {/* 9. Close All */}
      <ContextMenu.Item
        label="Close All"
        icon={<Trash2 className="w-3.5 h-3.5 text-[var(--status-danger-text)]" />}
        danger
        onSelect={() => void closeAllTabsWithPrompt()}
      />
    </ContextMenu>
  );
};
