import React, { Suspense, lazy } from "react";
import { Heart } from "lucide-react";
import { useUiStore } from "../store/uiStore";
import { DropdownMenu } from "../../shared/components/DropdownMenu";
import { Z_INDEX } from "../../core/constants/zIndex";
import { useEditorCommands } from "../../features/editor/hooks/useEditorCommands";
import { useWorkspaceStore } from "../../features/workspace/store/workspaceStore";
import { useIsWorkspaceLocked } from "../../features/workspace/hooks/useWorkspaceVault";
import { APP_TITLE } from "../../core/constants/app";
import { DonateMenuItems } from "./DonateMenuItems";
import { FileMenu } from "./menus/FileMenu";
import { EditMenu } from "./menus/EditMenu";
import { ViewMenu } from "./menus/ViewMenu";
import { ScriptsMenu } from "./menus/ScriptsMenu";
import { EncodingMenuItems } from "../../features/tabs/components/EncodingMenuItems";
import { LanguageMenuItems } from "./menus/LanguageMenuItems";
import { HelpMenuItems } from "./menus/HelpMenuItems";
import { MobileBrandMenu } from "./menus/MobileBrandMenu";

const InstallAppButton = lazy(() => import("./InstallAppButton"));

export const MenuBar: React.FC = () => {
  const openModal = useUiStore((s) => s.openModal);
  const editorCmds = useEditorCommands();
  const activeWorkspaceId = useWorkspaceStore((s) => s.activeWorkspaceId);
  const isWorkspaceLocked = useIsWorkspaceLocked(activeWorkspaceId);

  const triggerClass =
    "px-2 py-0.5 rounded hover:bg-[var(--bg-tab-hover)] hover:text-[var(--text-highlight)] transition-colors inline-block cursor-pointer shrink-0 whitespace-nowrap";
  const lockedMenuClass = isWorkspaceLocked
    ? "opacity-40 pointer-events-none"
    : "";

  return (
    <div
      style={{ zIndex: Z_INDEX.MENUBAR }}
      className="h-7 bg-[var(--bg-toolbar)] border-b border-[var(--border-color)] px-2 flex items-center gap-1 text-xs select-none text-[var(--text-main)]/85 shrink-0 relative overflow-x-auto overflow-y-hidden whitespace-nowrap scrollbar-none"
    >
      <DropdownMenu.Group openOnHover>
        <FileMenu triggerClass={triggerClass} editorCmds={editorCmds} />
        <div
          className={`flex items-center gap-1 transition-opacity ${lockedMenuClass}`}
          aria-disabled={isWorkspaceLocked || undefined}
        >
          <EditMenu triggerClass={triggerClass} editorCmds={editorCmds} />
          <ViewMenu triggerClass={triggerClass} editorCmds={editorCmds} />
          <ScriptsMenu triggerClass={triggerClass} />
        </div>

        {/* Desktop-only Menus */}
        <div className="hidden md:flex items-center gap-1">
          <div
            className={`flex items-center gap-1 transition-opacity ${lockedMenuClass}`}
            aria-disabled={isWorkspaceLocked || undefined}
          >
            <DropdownMenu
              alignGutter
              trigger={<span className={triggerClass}>Encoding</span>}
            >
              <EncodingMenuItems />
            </DropdownMenu>

            <DropdownMenu
              trigger={<span className={triggerClass}>Syntax</span>}
              scrollable
            >
              <LanguageMenuItems />
            </DropdownMenu>
          </div>

          <DropdownMenu trigger={<span className={triggerClass}>Settings</span>}>
            <DropdownMenu.Item
              label="Preferences..."
              commandId="settings.preferences"
              onSelect={() => openModal("preferences")}
            />
            <DropdownMenu.Item
              label="Shortcut Mapper..."
              commandId="settings.shortcutMapper"
              onSelect={() => openModal("shortcutMapper")}
            />
          </DropdownMenu>

          <DropdownMenu trigger={<span className={triggerClass}>Help</span>}>
            <HelpMenuItems />
          </DropdownMenu>
        </div>
      </DropdownMenu.Group>

      <div className="flex-1 min-w-2 shrink-0" />

      <Suspense fallback={null}>
        <InstallAppButton />
      </Suspense>

      <div className="hidden md:block">
        <DropdownMenu
          align="right"
          openOnHover
          trigger={
            <button
              type="button"
              className="flex items-center gap-1.5 text-xs text-[var(--text-main)]/85 hover:text-[var(--text-highlight)] px-2 py-1 rounded hover:bg-[var(--bg-tab-hover)] transition-colors cursor-pointer"
            >
              <Heart className="w-3.5 h-3.5 text-[var(--accent-red)] fill-[var(--accent-red)]/20" />
              <span>Donate</span>
            </button>
          }
        >
          <DonateMenuItems />
        </DropdownMenu>
      </div>

      <button
        type="button"
        onClick={() => openModal("about")}
        title={`About ${APP_TITLE}`}
        className="hidden md:flex items-center gap-1.5 text-xs font-medium text-[var(--accent)] hover:text-[var(--text-highlight)] px-2 py-1 rounded hover:bg-[var(--bg-tab-hover)] transition-colors cursor-pointer shrink-0 whitespace-nowrap"
      >
        <img
          src="/icon.svg"
          alt=""
          aria-hidden="true"
          className="w-3.5 h-3.5 shrink-0"
        />
        <span>{APP_TITLE}</span>
      </button>

      <MobileBrandMenu />
    </div>
  );
};
