import React from "react";
import { FileText, Copy, Share2, Link } from "lucide-react";
import { DropdownMenu } from "../../../shared/components/DropdownMenu";
import { supportsNativeShare } from "../services/shareService";

export interface ShareMenuItemsProps {
  /** Active tab name when a document tab is open; omit when none / vault locked. */
  activeTabName?: string;
  /** Share the active document via native Web Share API. */
  onShareDocument: () => void;
  /** Copy the active document content to clipboard. */
  onCopyDocumentContent: () => void;
  /** Share the Scripta app URL via native Web Share API. */
  onShareApp: () => void;
  /** Copy the shareable Scripta app URL to clipboard. */
  onCopyAppLink: () => void;
}

/**
 * Shared Share & Copy menu items used across Desktop toolbar dropdown
 * and Mobile overflow submenu.
 */
export const ShareMenuItems: React.FC<ShareMenuItemsProps> = ({
  activeTabName,
  onShareDocument,
  onCopyDocumentContent,
  onShareApp,
  onCopyAppLink,
}) => {
  const canShare = supportsNativeShare();

  return (
    <>
      {activeTabName !== undefined && (
        <>
          {canShare && (
            <DropdownMenu.Item
              icon={<FileText className="w-3.5 h-3.5 text-[var(--accent)]" />}
              label={`Share "${activeTabName || "Untitled"}"...`}
              onSelect={onShareDocument}
            />
          )}
          <DropdownMenu.Item
            icon={<Copy className="w-3.5 h-3.5 text-[var(--text-muted)]" />}
            label="Copy Document Content"
            onSelect={onCopyDocumentContent}
          />
          <DropdownMenu.Separator />
        </>
      )}
      {canShare && (
        <DropdownMenu.Item
          icon={<Share2 className="w-3.5 h-3.5 text-[var(--accent-blue)]" />}
          label="Share Scripta App..."
          onSelect={onShareApp}
        />
      )}
      <DropdownMenu.Item
        icon={<Link className="w-3.5 h-3.5 text-[var(--text-muted)]" />}
        label="Copy App Link"
        onSelect={onCopyAppLink}
      />
    </>
  );
};
