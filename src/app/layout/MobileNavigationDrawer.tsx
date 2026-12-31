import React, { Suspense, lazy } from "react";
import {
  Binary,
  Code2,
  Edit3,
  Eye,
  FileText,
  Folder,
  FolderCheck,
  FolderGit2,
  Heart,
  HelpCircle,
  Info,
  Keyboard,
  Laptop,
  Lock,
  Moon,
  Settings as SettingsIcon,
  ShieldCheck,
  Sun,
  Terminal,
  X,
} from "lucide-react";
import { useEditorStore } from "../../features/tabs/store";
import { useSettingsStore } from "../../features/settings/store/settingsStore";
import { useWorkspaceStore } from "../../features/workspace/store/workspaceStore";
import { useIsWorkspaceLocked } from "../../features/workspace/hooks/useWorkspaceVault";
import { workspaceCoordinator } from "../coordinators/workspaceCoordinator";
import { useUiStore } from "../store/uiStore";
import { APP_TITLE } from "../../core/constants/app";
import { SideDrawer } from "../../shared/components/SideDrawer";
import { DropdownMenu } from "../../shared/components/DropdownMenu";
import { useEditorCommands } from "../../features/editor/hooks/useEditorCommands";
import { FileMenuItems } from "./menus/FileMenu";
import { EditMenuItems } from "./menus/EditMenu";
import { ViewMenuItems } from "./menus/ViewMenu";
import { ScriptsMenuItems } from "./menus/ScriptsMenu";
import { EncodingMenuItems } from "../../features/tabs/components/EncodingMenuItems";
import { LanguageMenuItems } from "./menus/LanguageMenuItems";
import { WorkspaceMenuItems } from "../../features/workspace/components/WorkspaceMenuItems";
import { WorkspaceFolderSyncMenuItems } from "../../features/workspace/components/WorkspaceFolderSyncMenuItems";
import { ThemeMenuItems } from "../../features/settings/components/ThemeMenuItems";
import { HelpMenuItems } from "./menus/HelpMenuItems";
import { DonateMenuItems } from "./DonateMenuItems";

const InstallAppButton = lazy(() => import("./InstallAppButton"));

export interface MobileNavigationDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

/**
 * Left Navigation Drawer for mobile viewports (`< 768px`).
 * Lazy-loaded from `App.tsx`; reuses 100% of desktop `*MenuItems` through `DropdownMenu.Surface`.
 */
export const MobileNavigationDrawer: React.FC<MobileNavigationDrawerProps> = ({
  isOpen,
  onClose,
}) => {
  const editorCmds = useEditorCommands();
  const openModal = useUiStore((s) => s.openModal);
  const tabsCount = useEditorStore((s) => s.tabs.length);
  const theme = useSettingsStore((s) => s.settings.theme);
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

  const openAndCloseDrawer = (id: "workspaceInfo" | "preferences" | "shortcutMapper") => {
    onClose();
    openModal(id);
  };

  const header = (
    <div className="bg-[var(--bg-surface)] border-b border-[var(--border-color)]">
      <div className="flex items-center justify-between px-3.5 h-12">
        <div className="flex items-center gap-2 min-w-0">
          <img
            src="/icon.svg"
            alt=""
            aria-hidden="true"
            className="w-5 h-5 shrink-0"
          />
          <span className="font-semibold text-sm text-[var(--text-highlight)] truncate">
            {APP_TITLE}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close navigation menu"
          className="w-8 h-8 rounded-md flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-highlight)] hover:bg-[var(--bg-tab-hover)] transition-colors cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {activeWorkspace && (
        <div className="flex items-center justify-between gap-2 px-3.5 pb-2.5">
          <button
            type="button"
            onClick={() => openAndCloseDrawer("workspaceInfo")}
            className="flex-1 min-w-0 flex items-center gap-2 px-2.5 py-1.5 rounded-md bg-[var(--bg-app)]/70 border border-[var(--border-subtle)] hover:border-[var(--border-color)] text-left transition-colors cursor-pointer"
          >
            {isWorkspaceLocked ? (
              <Lock className="w-3.5 h-3.5 text-[var(--status-warning-text)] shrink-0" />
            ) : isEncryptedUnlocked ? (
              <ShieldCheck className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
            ) : isFolderLinked ? (
              <FolderCheck className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
            ) : (
              <Folder className="w-3.5 h-3.5 text-[var(--accent-yellow)] shrink-0" />
            )}
            <span className="flex-1 min-w-0 truncate text-xs font-medium text-[var(--text-main)]">
              {activeWorkspace.name}
            </span>
            <span className="text-[0.625rem] font-mono text-[var(--text-muted)] shrink-0">
              {tabsCount}
            </span>
            <Info className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
          </button>

          {isEncryptedUnlocked && (
            <button
              type="button"
              onClick={() => {
                onClose();
                void workspaceCoordinator.lockWorkspace(activeWorkspace.id);
              }}
              aria-label="Lock encrypted workspace"
              title="Lock Encrypted Workspace (Vault)"
              className="w-8 h-8 rounded-md flex items-center justify-center bg-[var(--bg-app)]/70 border border-[var(--border-subtle)] text-[var(--accent)] hover:bg-[var(--status-warning-bg)] hover:text-[var(--status-warning-text)] transition-colors cursor-pointer shrink-0"
            >
              <Lock className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}
    </div>
  );

  const footer = (
    <Suspense fallback={null}>
      <div className="px-3 py-2.5 border-t border-[var(--border-color)] bg-[var(--bg-surface)] empty:hidden">
        <InstallAppButton variant="drawer" onAfterClick={onClose} />
      </div>
    </Suspense>
  );

  return (
    <SideDrawer
      isOpen={isOpen}
      onClose={onClose}
      side="left"
      ariaLabel="Navigation menu"
      header={header}
      footer={footer}
      swipeContent={true}
    >
      <div
        role="menu"
        className="flex-1 min-h-0 overflow-y-auto overscroll-contain py-1.5 scrollbar-thin"
      >
        <DropdownMenu.Surface onClose={onClose} alignGutter>
          <DropdownMenu.Sub
            label="File"
            icon={<FileText className="w-4 h-4 text-[var(--accent)]" />}
            alignGutter
          >
            <FileMenuItems
              editorCmds={editorCmds}
              includeWorkspaceSubmenus={false}
            />
          </DropdownMenu.Sub>

          <DropdownMenu.Sub
            label="Edit"
            icon={<Edit3 className="w-4 h-4 text-[var(--accent-blue)]" />}
            disabled={isWorkspaceLocked}
          >
            <EditMenuItems editorCmds={editorCmds} />
          </DropdownMenu.Sub>

          <DropdownMenu.Sub
            label="View"
            icon={<Eye className="w-4 h-4 text-[var(--accent-purple)]" />}
            disabled={isWorkspaceLocked}
            alignGutter
          >
            <ViewMenuItems
              editorCmds={editorCmds}
              includeAppearanceSubmenu={false}
              hideTabBarToggle
            />
          </DropdownMenu.Sub>

          <DropdownMenu.Sub
            label="Scripts"
            icon={<Terminal className="w-4 h-4 text-[var(--accent-yellow)]" />}
            disabled={isWorkspaceLocked}
          >
            <ScriptsMenuItems />
          </DropdownMenu.Sub>

          <DropdownMenu.Separator />

          <DropdownMenu.Sub
            label="Encoding"
            icon={<Binary className="w-4 h-4 text-[var(--text-muted)]" />}
            disabled={isWorkspaceLocked}
            alignGutter
          >
            <EncodingMenuItems />
          </DropdownMenu.Sub>

          <DropdownMenu.Sub
            label="Syntax"
            icon={<Code2 className="w-4 h-4 text-[var(--accent-blue)]" />}
            disabled={isWorkspaceLocked}
          >
            <LanguageMenuItems />
          </DropdownMenu.Sub>

          <DropdownMenu.Separator />

          <DropdownMenu.Sub
            label="Workspace"
            icon={
              <Folder
                className={`w-4 h-4 ${
                  activeWorkspace?.lastSyncedAt
                    ? "text-[var(--accent-blue)]"
                    : "text-[var(--accent-yellow)]"
                }`}
              />
            }
            alignGutter
          >
            <WorkspaceMenuItems />
          </DropdownMenu.Sub>

          <DropdownMenu.Sub
            label="Folder & Cloud Sync"
            icon={<FolderGit2 className="w-4 h-4 text-[var(--accent-blue)]" />}
            alignGutter
          >
            <WorkspaceFolderSyncMenuItems />
          </DropdownMenu.Sub>

          <DropdownMenu.Sub
            label="Appearance"
            icon={
              theme === "dark" ? (
                <Moon className="w-4 h-4 text-[var(--accent-purple)]" />
              ) : theme === "light" ? (
                <Sun className="w-4 h-4 text-[var(--accent-yellow)]" />
              ) : (
                <Laptop className="w-4 h-4 text-[var(--accent-blue)]" />
              )
            }
            alignGutter
          >
            <ThemeMenuItems />
          </DropdownMenu.Sub>

          <DropdownMenu.Separator />

          <DropdownMenu.Item
            label="Preferences..."
            icon={<SettingsIcon className="w-4 h-4 text-[var(--accent)]" />}
            commandId="settings.preferences"
            onSelect={() => openModal("preferences")}
          />

          <DropdownMenu.Item
            label="Shortcut Mapper..."
            icon={<Keyboard className="w-4 h-4 text-[var(--accent-blue)]" />}
            commandId="settings.shortcutMapper"
            onSelect={() => openModal("shortcutMapper")}
          />

          <DropdownMenu.Sub
            label="Help & About"
            icon={<HelpCircle className="w-4 h-4 text-[var(--accent)]" />}
            alignGutter
          >
            <HelpMenuItems />
          </DropdownMenu.Sub>

          <DropdownMenu.Sub
            label="Donate"
            icon={
              <Heart className="w-4 h-4 text-[var(--accent-red)] fill-[var(--accent-red)]/20" />
            }
            alignGutter
          >
            <DonateMenuItems />
          </DropdownMenu.Sub>
        </DropdownMenu.Surface>
      </div>
    </SideDrawer>
  );
};

export default MobileNavigationDrawer;
