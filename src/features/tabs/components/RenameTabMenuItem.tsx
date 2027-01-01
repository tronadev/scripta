import React from "react";
import { PencilLine } from "lucide-react";
import type { FileTab } from "../../../core/types/file.types";
import { DropdownMenu } from "../../../shared/components/DropdownMenu";
import { promptRenameTab } from "../services/promptRenameTab";

export interface RenameTabMenuItemProps {
  tab: FileTab;
  label?: string;
}

export const RenameTabMenuItem: React.FC<RenameTabMenuItemProps> = ({
  tab,
  label = "Rename",
}) => {
  return (
    <DropdownMenu.Item
      label={label}
      icon={<PencilLine className="w-3.5 h-3.5 text-[var(--accent-blue)]" />}
      onSelect={() => void promptRenameTab(tab)}
    />
  );
};
