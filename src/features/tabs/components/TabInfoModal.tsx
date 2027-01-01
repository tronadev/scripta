import React, { useEffect, useRef, useState } from "react";
import {
  FileText,
  Folder,
  FolderKanban,
  Code2,
  Globe,
  AlignLeft,
  MapPin,
  Clock,
  HardDrive,
  Bookmark,
  Pin,
  Lock,
  Edit3,
  CheckCircle2,
  Copy,
  Check,
  Maximize2,
  FileType2,
  Image as ImageIcon,
  PencilLine,
} from "lucide-react";
import type { FileTab } from "../../../core/types/file.types";
import { formatDateTime } from "../../../core/utils/dateUtils";
import {
  formatByteSize,
  formatLanguageDisplayName,
} from "../../../core/utils/fileDetection";
import {
  getEncodedByteLength,
  getEncodingDescriptor,
} from "../../../core/encoding";
import { getBookmarksFromContent } from "../../../core/utils/bookmarkUtils";
import { useEditorCommands } from "../../editor/hooks/useEditorCommands";
import { useWorkspaceStore } from "../../workspace/store/workspaceStore";
import { useEditorStore } from "../store";
import { promptRenameTab } from "../services/promptRenameTab";
import { ModalWrapper } from "../../../shared/components/ModalWrapper";

export interface TabInfoModalProps {
  isOpen: boolean;
  tab: FileTab | null;
  onClose: () => void;
}

interface InfoCellProps {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
  className?: string;
}

const InfoCell: React.FC<InfoCellProps> = ({
  icon,
  label,
  value,
  className = "",
}) => (
  <div className={`flex items-start gap-2.5 min-w-0 ${className}`}>
    <span className="text-[var(--text-muted)] mt-0.5 shrink-0">{icon}</span>
    <div className="flex-1 min-w-0">
      <p className="text-[0.625rem] uppercase tracking-wider font-semibold text-[var(--text-muted)] mb-0.5">
        {label}
      </p>
      <div className="text-xs text-[var(--text-main)] break-words">
        {value}
      </div>
    </div>
  </div>
);

const PROSE_LANGUAGES = new Set(["markdown", "plaintext", "latex"]);

function parseImageFormat(dataUrl: string | undefined): string {
  if (!dataUrl) return "Image";
  const match = /^data:image\/([a-zA-Z0-9+.-]+);/i.exec(dataUrl);
  if (!match) return "Image";
  const subtype = match[1].toLowerCase();
  if (subtype === "svg+xml") return "SVG";
  return subtype.toUpperCase();
}

export const TabInfoModal: React.FC<TabInfoModalProps> = ({
  isOpen,
  tab,
  onClose,
}) => {
  const editorCmds = useEditorCommands();
  const activeWorkspaceName = useWorkspaceStore((s) => {
    const ws =
      s.workspaces.find((w) => w.id === s.activeWorkspaceId) || s.workspaces[0];
    return ws?.name ?? "Default";
  });
  const tabGroupName = useEditorStore((s) =>
    tab?.groupId ? s.tabGroups.find((g) => g.id === tab.groupId)?.name : undefined,
  );
  const [copiedPath, setCopiedPath] = useState(false);
  const [imageDims, setImageDims] = useState<{
    src: string;
    width: number;
    height: number;
  } | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const imageDataUrl = tab?.imageDataUrl;
  useEffect(() => {
    if (!isOpen || !imageDataUrl) return;
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (!cancelled) {
        setImageDims({
          src: imageDataUrl,
          width: img.naturalWidth,
          height: img.naturalHeight,
        });
      }
    };
    img.src = imageDataUrl;
    return () => {
      cancelled = true;
    };
  }, [isOpen, imageDataUrl]);

  if (!isOpen || !tab) return null;

  const isImage = Boolean(tab.imageDataUrl);
  const currentImageDims =
    imageDims && imageDims.src === tab.imageDataUrl ? imageDims : null;
  const contentSizeBytes = isImage
    ? (tab.imageDataUrl?.length ?? 0) * 0.75 // approximate base64 → bytes
    : getEncodedByteLength(tab.content, tab.encoding);

  const lineCount = isImage ? 0 : tab.content.split("\n").length;
  const charCount = isImage ? 0 : tab.content.length;
  const trimmedContent = isImage ? "" : tab.content.trim();
  const wordCount = trimmedContent ? trimmedContent.split(/\s+/).length : 0;
  const readingMinutes =
    PROSE_LANGUAGES.has(tab.language) && wordCount > 0
      ? Math.max(1, Math.ceil(wordCount / 200))
      : null;
  const bookmarkItems = isImage
    ? []
    : getBookmarksFromContent(tab.content, tab.bookmarks);
  const isExportedWithoutHandle = Boolean(!tab.fileHandle && tab.lastSavedAt);

  const hasStatusFlags = Boolean(tab.isPinned || tab.isLocked || tab.isModified);
  const statusIcon = tab.isLocked ? (
    <Lock className="w-3.5 h-3.5" />
  ) : tab.isModified ? (
    <Edit3 className="w-3.5 h-3.5" />
  ) : tab.isPinned ? (
    <Pin className="w-3.5 h-3.5" />
  ) : (
    <CheckCircle2 className="w-3.5 h-3.5" />
  );

  const handleCopyPath = async () => {
    if (!tab.fileHandle) return;
    try {
      await navigator.clipboard.writeText(tab.fileHandle.name);
      setCopiedPath(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedPath(false);
        copyTimerRef.current = null;
      }, 1500);
    } catch {
      // Clipboard API may be unavailable in restricted contexts
    }
  };

  const handleJumpToBookmark = (line: number) => {
    onClose();
    editorCmds.goToLine(line);
  };

  return (
    <ModalWrapper
      isOpen={isOpen}
      onClose={onClose}
      maxWidthClass="max-w-lg"
      containerHeightClass="h-auto max-h-[85vh]"
      icon={
        isImage ? (
          <ImageIcon className="w-4 h-4 text-[var(--accent-purple)]" />
        ) : (
          <FileText className="w-4 h-4 text-[var(--accent)]" />
        )
      }
      title={
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="truncate" title={tab.name}>
            {tab.name}
          </span>
          <button
            type="button"
            onClick={() => void promptRenameTab(tab)}
            className="p-1 rounded shrink-0 text-[var(--text-muted)] hover:text-[var(--accent-blue)] hover:bg-[var(--bg-tab-hover)] transition-colors cursor-pointer"
            title="Rename tab"
            aria-label="Rename tab"
          >
            <PencilLine className="w-3.5 h-3.5" />
          </button>
        </div>
      }
      footer={
        <div className="flex justify-end w-full">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs rounded bg-[var(--bg-modal-pane)] hover:bg-[var(--bg-tab-hover)] border border-[var(--border-color)] text-[var(--text-main)] transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      }
    >
      {/* Info Grid — uses --bg-modal-pane for crisp layered contrast in Light mode */}
      <div className="px-5 py-4 bg-[var(--bg-modal-pane)]">
        {/* Full-width File Path */}
        <div className="pb-3.5 border-b border-[var(--border-subtle)]">
          <InfoCell
            icon={<Folder className="w-3.5 h-3.5" />}
            label="File Path"
            value={
              tab.fileHandle ? (
                <div className="flex items-center justify-between gap-2 min-w-0">
                  <div className="min-w-0 flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-[var(--text-highlight)] break-all">
                      {tab.fileHandle.name}
                    </span>
                    <span className="text-[0.625rem] font-medium px-1.5 py-0.5 rounded-full bg-[var(--status-success-bg)] border border-[var(--status-success-border)] text-[var(--status-success-text)]">
                      Linked
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopyPath()}
                    className="p-1 rounded shrink-0 text-[var(--text-muted)] hover:text-[var(--text-highlight)] hover:bg-[var(--bg-tab-hover)] transition-colors cursor-pointer"
                    title={copiedPath ? "Copied!" : "Copy file name"}
                    aria-label={copiedPath ? "Copied file name" : "Copy file name"}
                  >
                    {copiedPath ? (
                      <Check className="w-3.5 h-3.5 text-[var(--status-success-text)]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              ) : (
                <span className="text-[var(--text-main)]">
                  In browser storage{" "}
                  <span className="text-[var(--text-muted)]">
                    (not linked to disk)
                  </span>
                </span>
              )
            }
          />
        </div>

        {/* Compact 2-Column Metadata Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 pt-3.5">
          {isImage && (
            <>
              <InfoCell
                icon={<Maximize2 className="w-3.5 h-3.5" />}
                label="Dimensions"
                value={
                  currentImageDims ? (
                    <span className="tabular-nums">
                      {currentImageDims.width.toLocaleString()} ×{" "}
                      {currentImageDims.height.toLocaleString()} px
                    </span>
                  ) : (
                    <span className="text-[var(--text-muted)] italic">
                      Reading...
                    </span>
                  )
                }
              />
              <InfoCell
                icon={<FileType2 className="w-3.5 h-3.5" />}
                label="Format"
                value={
                  <span className="font-medium text-[var(--text-highlight)]">
                    {parseImageFormat(tab.imageDataUrl)}
                  </span>
                }
              />
            </>
          )}

          {!isImage && (
            <InfoCell
              icon={<Code2 className="w-3.5 h-3.5" />}
              label="Language"
              value={
                <span className="font-medium text-[var(--text-highlight)]">
                  {formatLanguageDisplayName(tab.language)}
                </span>
              }
            />
          )}

          {!isImage && (
            <InfoCell
              icon={<Globe className="w-3.5 h-3.5" />}
              label="Encoding"
              value={
                <span className="font-mono">
                  {getEncodingDescriptor(tab.encoding).label}
                </span>
              }
            />
          )}

          {!isImage && (
            <InfoCell
              icon={<AlignLeft className="w-3.5 h-3.5" />}
              label="Line Ending"
              value={
                <span>
                  {tab.lineEnding === "CRLF" ? "Windows (CRLF)" : "Unix (LF)"}
                </span>
              }
            />
          )}

          {!isImage && tab.cursorPos && (
            <InfoCell
              icon={<MapPin className="w-3.5 h-3.5" />}
              label="Cursor Position"
              value={
                <span className="font-mono">
                  Ln {tab.cursorPos.line}, Col {tab.cursorPos.col}
                  {tab.cursorPos.selectedChars > 0 && (
                    <span className="ml-1.5 text-[var(--status-success-text)] font-sans">
                      ({tab.cursorPos.selectedChars.toLocaleString()} selected)
                    </span>
                  )}
                </span>
              }
            />
          )}

          <InfoCell
            icon={<HardDrive className="w-3.5 h-3.5" />}
            label="Size"
            value={
              <div className="tabular-nums">
                <span>
                  {formatByteSize(contentSizeBytes)}
                  {!isImage && (
                    <span className="text-[var(--text-muted)]">
                      {" "}
                      · {lineCount.toLocaleString()} lines ·{" "}
                      {charCount.toLocaleString()} chars
                    </span>
                  )}
                </span>
                {!isImage && wordCount > 0 && (
                  <p className="text-[0.6875rem] text-[var(--text-muted)] mt-0.5">
                    {wordCount.toLocaleString()}{" "}
                    {wordCount === 1 ? "word" : "words"}
                    {readingMinutes !== null
                      ? ` · ~${readingMinutes} min read`
                      : ""}
                  </p>
                )}
              </div>
            }
          />

          <InfoCell
            icon={<Clock className="w-3.5 h-3.5" />}
            label={isExportedWithoutHandle ? "Last Exported" : "Last Saved"}
            value={
              tab.lastSavedAt ? (
                <span
                  title={
                    isExportedWithoutHandle
                      ? "Last downloaded copy — tab is also auto-saved in browser storage"
                      : undefined
                  }
                >
                  {formatDateTime(tab.lastSavedAt)}
                </span>
              ) : tab.fileLastModified ? (
                <span title="Last modified time reported by the local file">
                  {formatDateTime(tab.fileLastModified)}{" "}
                  <span className="text-[var(--text-muted)]">(file)</span>
                </span>
              ) : tab.fileHandle ? (
                <span className="text-[var(--text-muted)] italic">
                  Not saved this session
                </span>
              ) : (
                <span className="text-[var(--text-muted)] italic">
                  Not saved to disk
                </span>
              )
            }
          />

          <InfoCell
            icon={statusIcon}
            label="Status"
            value={
              hasStatusFlags ? (
                <div className="flex flex-wrap gap-1.5">
                  {tab.isPinned && (
                    <span className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[0.625rem] bg-[var(--status-warning-bg)] border border-[var(--status-warning-border)] text-[var(--status-warning-text)]">
                      <Pin className="w-2.5 h-2.5" />
                      Pinned
                    </span>
                  )}
                  {tab.isLocked && (
                    <span className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[0.625rem] bg-[var(--status-warning-bg)] border border-[var(--status-warning-border)] text-[var(--status-warning-text)]">
                      <Lock className="w-2.5 h-2.5" />
                      Locked
                    </span>
                  )}
                  {tab.isModified && (
                    <span className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[0.625rem] bg-[var(--status-info-bg)] border border-[var(--status-info-border)] text-[var(--status-info-text)]">
                      <Edit3 className="w-2.5 h-2.5" />
                      Modified
                    </span>
                  )}
                </div>
              ) : (
                <span className="text-[var(--text-main)]">Clean</span>
              )
            }
          />

          <InfoCell
            icon={<FolderKanban className="w-3.5 h-3.5" />}
            label="Workspace"
            value={
              <span className="truncate block">
                <span className="text-[var(--text-main)]">
                  {activeWorkspaceName}
                </span>
                {tabGroupName && (
                  <span className="text-[var(--text-muted)]">
                    {" "}
                    · {tabGroupName}
                  </span>
                )}
              </span>
            }
          />
        </div>

        {/* Full-width Bookmarks row (prevents orphan wrapping & caps height) */}
        {!isImage && (
          <div className="pt-3.5 mt-3.5 border-t border-[var(--border-subtle)]">
            <InfoCell
              icon={<Bookmark className="w-3.5 h-3.5" />}
              label={
                bookmarkItems.length > 0
                  ? `Bookmarks (${bookmarkItems.length})`
                  : "Bookmarks"
              }
              value={
                bookmarkItems.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto pr-1">
                    {bookmarkItems.map((bm) => (
                      <button
                        key={bm.line}
                        type="button"
                        onClick={() => handleJumpToBookmark(bm.line)}
                        title={`Jump to line ${bm.line}: ${bm.text}`}
                        className="px-2 py-0.5 rounded text-[0.625rem] font-mono bg-[var(--status-success-bg)] border border-[var(--status-success-border)] text-[var(--status-success-text)] hover:bg-[var(--accent)]/20 hover:border-[var(--accent)] transition-colors cursor-pointer"
                      >
                        #{bm.line}
                      </button>
                    ))}
                  </div>
                ) : (
                  <span className="text-[var(--text-muted)] italic">None</span>
                )
              }
            />
          </div>
        )}
      </div>
    </ModalWrapper>
  );
};
