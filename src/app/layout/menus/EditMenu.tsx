import React from "react";
import { useEditorStore } from "../../../features/tabs/store";
import { useUiStore } from "../../store/uiStore";
import { ConvertCaseMenuItems } from "../../../features/editor/components/ConvertCaseMenuItems";
import { DropdownMenu } from "../../../shared/components/DropdownMenu";
import type { useEditorCommands } from "../../../features/editor/hooks/useEditorCommands";

export interface EditMenuItemsProps {
  editorCmds: ReturnType<typeof useEditorCommands>;
}

export const EditMenuItems: React.FC<EditMenuItemsProps> = ({
  editorCmds,
}) => {
  const toggleSearch = useEditorStore((s) => s.toggleSearch);
  const openModal = useUiStore((s) => s.openModal);

  return (
    <>
      <DropdownMenu.Item
        label="Find & Replace..."
        commandId="edit.findReplace"
        onSelect={() => toggleSearch(true)}
      />
      <DropdownMenu.Item
        label="Go to..."
        commandId="edit.goTo"
        onSelect={() => openModal("goTo")}
      />
      <DropdownMenu.Separator />

      <DropdownMenu.Item
        label="Duplicate Current Line"
        commandId="edit.duplicateLine"
        onSelect={editorCmds.duplicateLine}
      />
      <DropdownMenu.Item
        label="Delete Current Line"
        commandId="edit.deleteLine"
        onSelect={editorCmds.deleteLine}
      />
      <DropdownMenu.Item
        label="Move Line Up"
        commandId="edit.moveLineUp"
        onSelect={editorCmds.moveLineUp}
      />
      <DropdownMenu.Item
        label="Move Line Down"
        commandId="edit.moveLineDown"
        onSelect={editorCmds.moveLineDown}
      />
      <DropdownMenu.Item
        label="Join Lines"
        commandId="edit.joinLines"
        onSelect={editorCmds.joinLines}
      />
      <DropdownMenu.Separator />

      <DropdownMenu.Sub label="Comment/Uncomment">
        <DropdownMenu.Item
          label="Toggle Single Line Comment"
          commandId="edit.toggleComment"
          onSelect={editorCmds.toggleComment}
        />
        <DropdownMenu.Item
          label="Toggle Block Comment"
          commandId="edit.toggleBlockComment"
          onSelect={editorCmds.toggleBlockComment}
        />
      </DropdownMenu.Sub>

      <DropdownMenu.Sub label="Convert Case to">
        <ConvertCaseMenuItems editorCmds={editorCmds} />
      </DropdownMenu.Sub>

      <DropdownMenu.Sub label="Line Operations">
        <DropdownMenu.Item
          label="Sort Lines Lexicographically Ascending"
          commandId="edit.sortAsc"
          onSelect={editorCmds.sortLinesAscending}
        />
        <DropdownMenu.Item
          label="Sort Lines Lexicographically Descending"
          commandId="edit.sortDesc"
          onSelect={editorCmds.sortLinesDescending}
        />
        <DropdownMenu.Item
          label="Sort Lines as Integers Ascending"
          commandId="edit.sortIntAsc"
          onSelect={editorCmds.sortLinesIntegerAsc}
        />
        <DropdownMenu.Item
          label="Sort Lines as Integers Descending"
          commandId="edit.sortIntDesc"
          onSelect={editorCmds.sortLinesIntegerDesc}
        />
        <DropdownMenu.Separator />
        <DropdownMenu.Item
          label="Remove Empty Lines"
          commandId="edit.removeEmptyLines"
          onSelect={editorCmds.removeEmptyLines}
        />
        <DropdownMenu.Item
          label="Remove Duplicate Lines"
          commandId="edit.removeDuplicateLines"
          onSelect={editorCmds.removeDuplicateLines}
        />
      </DropdownMenu.Sub>

      <DropdownMenu.Sub label="Blank Operations">
        <DropdownMenu.Item
          label="Trim Trailing Space"
          commandId="edit.trimTrailing"
          onSelect={editorCmds.trimTrailing}
        />
        <DropdownMenu.Item
          label="Trim Leading Space"
          commandId="edit.trimLeading"
          onSelect={editorCmds.trimLeading}
        />
        <DropdownMenu.Item
          label="Trim Trailing and Leading Space"
          commandId="edit.trimBoth"
          onSelect={editorCmds.trimBoth}
        />
        <DropdownMenu.Item
          label="EOL to Space"
          commandId="edit.eolToSpace"
          onSelect={editorCmds.eolToSpace}
        />
      </DropdownMenu.Sub>

      <DropdownMenu.Sub label="EOL Conversion">
        <DropdownMenu.Item
          label="Windows (CRLF)"
          commandId="edit.convertEolCRLF"
          onSelect={() => editorCmds.convertLineEnding("CRLF")}
        />
        <DropdownMenu.Item
          label="Unix (LF)"
          commandId="edit.convertEolLF"
          onSelect={() => editorCmds.convertLineEnding("LF")}
        />
      </DropdownMenu.Sub>

      <DropdownMenu.Separator />

      <DropdownMenu.Sub label="Insert">
        <DropdownMenu.Item
          label="Date Time (Short)"
          commandId="edit.insertDateTimeShort"
          onSelect={() => editorCmds.insertDateTime("short")}
        />
        <DropdownMenu.Item
          label="Date Time (Long)"
          commandId="edit.insertDateTimeLong"
          onSelect={() => editorCmds.insertDateTime("long")}
        />
        <DropdownMenu.Separator />
        <DropdownMenu.Item
          label="Character..."
          commandId="edit.insertCharacter"
          onSelect={() => openModal("insertCharacter", { insertTab: "characters" })}
        />
        <DropdownMenu.Item
          label="Emoticon..."
          commandId="edit.insertEmoticon"
          onSelect={() => openModal("insertCharacter", { insertTab: "emoticons" })}
        />
        <DropdownMenu.Item
          label="Toggle Unicode Hex"
          commandId="edit.toggleUnicodeHex"
          onSelect={editorCmds.toggleUnicodeHex}
        />
      </DropdownMenu.Sub>
    </>
  );
};

interface EditMenuProps {
  triggerClass: string;
  editorCmds: ReturnType<typeof useEditorCommands>;
}

export const EditMenu: React.FC<EditMenuProps> = ({
  triggerClass,
  editorCmds,
}) => (
  <DropdownMenu
    mobilePresentation="sheet"
    mobileTitle="Edit"
    trigger={<span className={triggerClass}>Edit</span>}
  >
    <EditMenuItems editorCmds={editorCmds} />
  </DropdownMenu>
);
