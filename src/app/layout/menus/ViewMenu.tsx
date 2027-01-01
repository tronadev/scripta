import React from "react";
import {
  Columns,
  Columns2,
  Eye,
  FoldVertical,
  FolderTree,
  Maximize2,
  RotateCcw,
  SlidersHorizontal,
  UnfoldVertical,
  AArrowDown,
  AArrowUp,
} from "lucide-react";
import { useEditorStore } from "../../../features/tabs/store";
import { useSettingsStore } from "../../../features/settings/store/settingsStore";
import { useSplitEditorStore } from "../../../features/editor/store/splitEditorStore";
import { ThemeMenuItems } from "../../../features/settings/components/ThemeMenuItems";
import { DropdownMenu } from "../../../shared/components/DropdownMenu";
import { useFullscreen } from "../../../shared/hooks/useFullscreen";
import type { useEditorCommands } from "../../../features/editor/hooks/useEditorCommands";

export interface ViewMenuItemsProps {
  editorCmds: ReturnType<typeof useEditorCommands>;
  /** When false, omits Appearance submenu (e.g. when already placed at top level in MobileNavigationDrawer). */
  includeAppearanceSubmenu?: boolean;
  /** When true, hides the desktop Tab Bar toggle (mobile always uses the Right Tab Drawer). */
  hideTabBarToggle?: boolean;
}

export const ViewMenuItems: React.FC<ViewMenuItemsProps> = ({
  editorCmds,
  includeAppearanceSubmenu = true,
  hideTabBarToggle = false,
}) => {
  const previewMode = useEditorStore((s) => s.previewMode);
  const setPreviewMode = useEditorStore((s) => s.setPreviewMode);
  const isSplitEditorOpen = useSplitEditorStore((s) => s.isSplitEditorOpen);
  const toggleSplitEditor = useSplitEditorStore((s) => s.toggleSplitEditor);
  const settings = useSettingsStore((s) => s.settings);
  const setFontSize = useSettingsStore((s) => s.setFontSize);
  const resetFontSize = useSettingsStore((s) => s.resetFontSize);
  const toggleToolbar = useSettingsStore((s) => s.toggleToolbar);
  const toggleStatusBar = useSettingsStore((s) => s.toggleStatusBar);
  const toggleTabBar = useSettingsStore((s) => s.toggleTabBar);
  const toggleLineNumbers = useSettingsStore((s) => s.toggleLineNumbers);
  const toggleWhitespace = useSettingsStore((s) => s.toggleWhitespace);
  const { isFullscreen, toggleFullscreen } = useFullscreen();

  return (
    <>
      <DropdownMenu.Sub
        label="Panel Layout"
        icon={<Columns className="w-3.5 h-3.5" />}
      >
        <DropdownMenu.Item
          label="Split Editor & Preview"
          commandId="view.splitMode"
          onSelect={() => {
            useSplitEditorStore.getState().closeSplitEditor();
            setPreviewMode("split");
          }}
          checked={!isSplitEditorOpen && previewMode === "split"}
        />
        <DropdownMenu.Item
          label="Editor Only"
          commandId="view.editorOnly"
          onSelect={() => {
            useSplitEditorStore.getState().closeSplitEditor();
            setPreviewMode("editor-only");
          }}
          checked={!isSplitEditorOpen && previewMode === "editor-only"}
        />
        <DropdownMenu.Item
          label="Preview Only"
          commandId="view.previewOnly"
          onSelect={() => {
            useSplitEditorStore.getState().closeSplitEditor();
            setPreviewMode("preview-only");
          }}
          checked={!isSplitEditorOpen && previewMode === "preview-only"}
        />
        <DropdownMenu.Separator />
        <DropdownMenu.Item
          label="Split Editor (Side by Side)"
          icon={<Columns2 className="w-3.5 h-3.5" />}
          checked={isSplitEditorOpen}
          onSelect={() => {
            const state = useEditorStore.getState();
            const fallback =
              state.tabs.find((t) => t.id !== state.activeTabId)?.id ??
              state.activeTabId;
            toggleSplitEditor(fallback);
          }}
        />
      </DropdownMenu.Sub>

      <DropdownMenu.Separator />

      <DropdownMenu.Sub
        label="Show / Hide"
        icon={<Eye className="w-3.5 h-3.5" />}
        alignGutter
      >
        <DropdownMenu.Item
          label="Toolbar"
          commandId="view.toggleToolbar"
          checked={settings.showToolbar}
          onSelect={toggleToolbar}
        />
        <DropdownMenu.Item
          label="Status Bar"
          commandId="view.toggleStatusBar"
          checked={settings.showStatusBar}
          onSelect={toggleStatusBar}
        />
        {!hideTabBarToggle && (
          <DropdownMenu.Item
            label="Tab Bar"
            commandId="view.toggleTabBar"
            checked={settings.showTabBar}
            onSelect={toggleTabBar}
          />
        )}
        <DropdownMenu.Separator />
        <DropdownMenu.Item
          label="Line Numbers"
          commandId="view.toggleLineNumbers"
          checked={settings.showLineNumbers}
          onSelect={toggleLineNumbers}
        />
        <DropdownMenu.Item
          label="Whitespace & Tabs"
          commandId="view.toggleWhitespace"
          checked={settings.showWhitespace}
          onSelect={toggleWhitespace}
        />
      </DropdownMenu.Sub>

      {includeAppearanceSubmenu && (
        <DropdownMenu.Sub
          label="Appearance"
          icon={<SlidersHorizontal className="w-3.5 h-3.5" />}
          alignGutter
        >
          <ThemeMenuItems includeWordWrap />
        </DropdownMenu.Sub>
      )}

      <DropdownMenu.Sub
        label="Code Folding"
        icon={<FolderTree className="w-3.5 h-3.5" />}
        alignGutter
      >
        <DropdownMenu.Item
          label="Fold All"
          icon={<FoldVertical className="w-3.5 h-3.5" />}
          commandId="view.foldAll"
          onSelect={editorCmds.foldAll}
        />
        <DropdownMenu.Item
          label="Unfold All"
          icon={<UnfoldVertical className="w-3.5 h-3.5" />}
          commandId="view.unfoldAll"
          onSelect={editorCmds.unfoldAll}
        />
      </DropdownMenu.Sub>

      <DropdownMenu.Separator />

      <DropdownMenu.Item
        label="Increase Font Size"
        icon={<AArrowUp className="w-3.5 h-3.5" />}
        commandId="view.zoomIn"
        onSelect={() => setFontSize(2)}
      />
      <DropdownMenu.Item
        label="Decrease Font Size"
        icon={<AArrowDown className="w-3.5 h-3.5" />}
        commandId="view.zoomOut"
        onSelect={() => setFontSize(-2)}
      />
      <DropdownMenu.Item
        label="Restore Default Zoom"
        icon={<RotateCcw className="w-3.5 h-3.5" />}
        commandId="view.zoomReset"
        onSelect={resetFontSize}
      />

      <DropdownMenu.Separator />

      <DropdownMenu.Item
        label="Full Screen"
        icon={<Maximize2 className="w-3.5 h-3.5" />}
        commandId="view.fullScreen"
        checked={isFullscreen}
        closeOnSelect={true}
        onSelect={toggleFullscreen}
      />
    </>
  );
};

interface ViewMenuProps {
  triggerClass: string;
  editorCmds: ReturnType<typeof useEditorCommands>;
}

export const ViewMenu: React.FC<ViewMenuProps> = ({
  triggerClass,
  editorCmds,
}) => (
  <DropdownMenu
    mobilePresentation="sheet"
    mobileTitle="View"
    alignGutter
    trigger={<span className={triggerClass}>View</span>}
  >
    <ViewMenuItems editorCmds={editorCmds} />
  </DropdownMenu>
);
