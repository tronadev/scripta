import type { FileTab } from "../../../core/types/file.types";
import { dialog } from "../../../shared/dialog/dialogStore";
import { useEditorStore } from "../store";

/**
 * Opens the standard Rename Tab prompt dialog and applies the trimmed name to the store.
 * Shared across `RenameTabMenuItem` and `MobileAppBar` long-press.
 */
export async function promptRenameTab(tab: FileTab): Promise<void> {
  const newName = await dialog.prompt({
    title: "Rename Tab",
    message: "Enter a new name for the tab",
    initialValue: tab.name,
    validate: (value) => {
      if (value.trim().length === 0) {
        return "Name cannot be empty";
      }
      return null;
    },
  });
  const trimmedName = newName?.trim();
  if (trimmedName) {
    useEditorStore.getState().renameTab(tab.id, trimmedName);
  }
}
