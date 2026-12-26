import React from "react";
import {
  Columns,
  Eye,
  FoldVertical,
  FolderTree,
  Maximize2,
  RotateCcw,
  SlidersHorizontal,
  UnfoldVertical,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useEditorStore } from "../../../features/tabs/store";
import { useSettingsStore } from "../../../features/settings/store/settingsStore";
import { ThemeMenuItems } from "../../../features/settings/components/ThemeMenuItems";
import { DropdownMenu } from "../../../shared/components/DropdownMenu";
import { useFullscreen } from "../../../shared/hooks/useFullscreen";
import type { useEditorCommands } from "../../../features/editor/hooks/useEditorCommands";

interface ViewMenuProps {
  triggerClass: string;
  editorCmds: ReturnType<typeof useEditorCommands>;
}

export const ViewMenu: React.FC<ViewMenuProps> = ({
  triggerClass,
  editorCmds,
}) => {
  const previewMode = useEditorStore((s) => s.previewMode);
  const setPreviewMode = useEditorStore((s) => s.setPreviewMode);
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
    <DropdownMenu
      topDialogOnMobile
      alignGutter
      trigger={<span className={triggerClass}>View</span>}
    >
      <DropdownMenu.Sub
        label="Panel Layout"
        icon={<Columns className="w-3.5 h-3.5" />}
      >
        <DropdownMenu.Item
          label="Split Editor & Preview"
          commandId="view.splitMode"
          onSelect={() => setPreviewMode("split")}
          checked={previewMode === "split"}
        />
        <DropdownMenu.Item
          label="Editor Only"
          commandId="view.editorOnly"
          onSelect={() => setPreviewMode("editor-only")}
          checked={previewMode === "editor-only"}
        />
        <DropdownMenu.Item
          label="Preview Only"
          commandId="view.previewOnly"
          onSelect={() => setPreviewMode("preview-only")}
          checked={previewMode === "preview-only"}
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
        <DropdownMenu.Item
          label="Tab Bar"
          commandId="view.toggleTabBar"
          checked={settings.showTabBar}
          onSelect={toggleTabBar}
        />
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

      <DropdownMenu.Sub
        label="Appearance"
        icon={<SlidersHorizontal className="w-3.5 h-3.5" />}
        alignGutter
      >
        <ThemeMenuItems includeWordWrap />
      </DropdownMenu.Sub>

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
        label="Zoom In"
        icon={<ZoomIn className="w-3.5 h-3.5" />}
        commandId="view.zoomIn"
        onSelect={() => setFontSize(2)}
      />
      <DropdownMenu.Item
        label="Zoom Out"
        icon={<ZoomOut className="w-3.5 h-3.5" />}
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
        onSelect={toggleFullscreen}
      />
    </DropdownMenu>
  );
};
