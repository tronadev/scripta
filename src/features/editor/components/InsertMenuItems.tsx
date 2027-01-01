import React from "react";
import { Clock, Hash, Omega, Smile } from "lucide-react";
import { useUiStore } from "../../../app/store/uiStore";
import { DropdownMenu } from "../../../shared/components/DropdownMenu";
import type { useEditorCommands } from "../hooks/useEditorCommands";

export interface InsertMenuItemsProps {
  editorCmds: ReturnType<typeof useEditorCommands>;
}

/**
 * Single source of truth for Insert menu items shared across
 * Edit MenuBar, Mobile Navigation Drawer, Desktop Toolbar, and Mobile More Actions sheet.
 */
export const InsertMenuItems: React.FC<InsertMenuItemsProps> = ({
  editorCmds,
}) => {
  const openModal = useUiStore((s) => s.openModal);

  return (
    <>
      <DropdownMenu.Item
        label="Date Time (Short)"
        icon={<Clock className="w-3.5 h-3.5 text-[var(--text-muted)]" />}
        commandId="edit.insertDateTimeShort"
        onSelect={() => editorCmds.insertDateTime("short")}
      />
      <DropdownMenu.Item
        label="Date Time (Long)"
        icon={<Clock className="w-3.5 h-3.5 text-[var(--accent-blue)]" />}
        commandId="edit.insertDateTimeLong"
        onSelect={() => editorCmds.insertDateTime("long")}
      />
      <DropdownMenu.Separator />
      <DropdownMenu.Item
        label="Character..."
        icon={<Omega className="w-3.5 h-3.5 text-[var(--accent)]" />}
        commandId="edit.insertCharacter"
        onSelect={() => openModal("insertCharacter", { insertTab: "characters" })}
      />
      <DropdownMenu.Item
        label="Emoticon..."
        icon={<Smile className="w-3.5 h-3.5 text-[var(--accent-yellow)]" />}
        commandId="edit.insertEmoticon"
        onSelect={() => openModal("insertCharacter", { insertTab: "emoticons" })}
      />
      <DropdownMenu.Item
        label="Toggle Unicode Hex"
        icon={<Hash className="w-3.5 h-3.5 text-[var(--accent-purple)]" />}
        commandId="edit.toggleUnicodeHex"
        onSelect={editorCmds.toggleUnicodeHex}
      />
    </>
  );
};
