import React from "react";
import { UploadCloud, FilePlus2, FileText } from "lucide-react";
import { Z_INDEX } from "../../../core/constants/zIndex";
import type { DropTargetZone } from "../hooks/useFileDrop";

interface FileDropOverlayProps {
  activeFileName?: string;
  canAppend?: boolean;
  appendDisabledReason?: string;
  dragTargetZone: DropTargetZone;
  onSelectZone: (zone: DropTargetZone) => void;
  onDropZone: (e: React.DragEvent, zone: DropTargetZone) => void;
}

export const FileDropOverlay: React.FC<FileDropOverlayProps> = ({
  activeFileName,
  canAppend = true,
  appendDisabledReason,
  dragTargetZone,
  onSelectZone,
  onDropZone,
}) => {
  return (
    <div
      style={{ zIndex: Z_INDEX.WORKSPACE_FLOATING }}
      className="absolute inset-0 bg-[var(--bg-app)]/90 backdrop-blur-xs p-4 flex flex-col gap-3 animate-fade-in select-none"
    >
      {/* Header banner */}
      <div className="flex items-center justify-center gap-2 py-1 text-xs text-[var(--text-muted)] shrink-0">
        <UploadCloud className="w-4 h-4 text-[var(--accent)] animate-bounce" />
        <span>
          {canAppend
            ? "Choose action by dropping into left or right zone:"
            : "Drop file to open as a new tab:"}
        </span>
      </div>

      {/* 2 Zones (Left / Right) when append is allowed, else 1 full-width Open zone */}
      <div
        className={`flex-1 grid gap-4 h-full py-1.5 ${
          canAppend ? "grid-cols-1 md:grid-cols-2" : "grid-cols-1"
        }`}
      >
        {/* Left / Full Zone: Open as New Linked Tab(s) */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            e.stopPropagation();
            e.dataTransfer.dropEffect = "copy";
            onSelectZone("open");
          }}
          onDrop={(e) => onDropZone(e, "open")}
          className={`relative flex flex-col items-center justify-center p-6 rounded-lg border-2 border-dashed transition-all duration-200 cursor-pointer ${
            dragTargetZone === "open" || !canAppend
              ? "border-[var(--accent)] bg-[var(--accent)]/15 scale-[1.01] shadow-lg shadow-[var(--accent)]/10"
              : "border-[var(--border-color)] bg-[var(--bg-surface)]/60 hover:border-[var(--accent)]/50"
          }`}
        >
          {/* Edge labels visible even when a file manager covers the center of the screen */}
          {(["top", "bottom"] as const).map((edge) => (
            <span
              key={edge}
              aria-hidden="true"
              className={`pointer-events-none absolute left-1/2 -translate-x-1/2 ${
                edge === "top" ? "-top-3" : "-bottom-3"
              } inline-flex items-center gap-1 px-2 py-0.5 rounded-full border bg-[var(--bg-app)] text-[0.6875rem] font-semibold whitespace-nowrap transition-colors ${
                dragTargetZone === "open" || !canAppend
                  ? "border-[var(--accent)] text-[var(--accent)]"
                  : "border-[var(--border-color)] text-[var(--text-muted)]"
              }`}
            >
              <FilePlus2 className="w-3 h-3 shrink-0" />
              <span>Open as New Tab(s)</span>
            </span>
          ))}

          <div
            className={`w-14 h-14 rounded-full flex items-center justify-center mb-3 transition-colors ${
              dragTargetZone === "open" || !canAppend
                ? "bg-[var(--accent)] text-[var(--bg-app)] shadow-md"
                : "bg-[var(--bg-surface)] text-[var(--accent)] border border-[var(--border-color)]"
            }`}
          >
            <FilePlus2 className="w-7 h-7" />
          </div>
          <h2 className="text-base md:text-lg font-bold text-[var(--text-highlight)]">
            Open as New Tab(s)
          </h2>
          <p className="text-xs text-[var(--text-muted)] text-center mt-1 max-w-xs">
            Creates linked document tab(s) with direct local file saving support
          </p>
          {!canAppend && appendDisabledReason && (
            <p className="text-[0.6875rem] text-[var(--status-warning-text)] text-center mt-2">
              {appendDisabledReason}
            </p>
          )}
          <span className="mt-3 text-[0.625rem] uppercase tracking-wider font-semibold px-2 py-0.5 rounded-full bg-[var(--accent)]/20 text-[var(--accent)]">
            Default / Linked Files
          </span>
        </div>

        {/* Right Zone: Append / Insert at Cursor */}
        {canAppend && (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              e.stopPropagation();
              e.dataTransfer.dropEffect = "copy";
              onSelectZone("append");
            }}
            onDrop={(e) => onDropZone(e, "append")}
            className={`relative flex flex-col items-center justify-center p-6 rounded-lg border-2 border-dashed transition-all duration-200 cursor-pointer ${
              dragTargetZone === "append"
                ? "border-[var(--accent-blue)] bg-[var(--accent-blue)]/15 scale-[1.01] shadow-lg shadow-[var(--accent-blue)]/10"
                : "border-[var(--border-color)] bg-[var(--bg-surface)]/60 hover:border-[var(--accent-blue)]/50"
            }`}
          >
            {/* Edge labels visible even when a file manager covers the center of the screen */}
            {(["top", "bottom"] as const).map((edge) => (
              <span
                key={edge}
                aria-hidden="true"
                className={`pointer-events-none absolute left-1/2 -translate-x-1/2 ${
                  edge === "top" ? "-top-3" : "-bottom-3"
                } inline-flex items-center gap-1 px-2 py-0.5 rounded-full border bg-[var(--bg-app)] text-[0.6875rem] font-semibold whitespace-nowrap transition-colors ${
                  dragTargetZone === "append"
                    ? "border-[var(--accent-blue)] text-[var(--accent-blue)]"
                    : "border-[var(--border-color)] text-[var(--text-muted)]"
                }`}
              >
                <FileText className="w-3 h-3 shrink-0" />
                <span>Append to Current File</span>
              </span>
            ))}

            <div
              className={`w-14 h-14 rounded-full flex items-center justify-center mb-3 transition-colors ${
                dragTargetZone === "append"
                  ? "bg-[var(--accent-blue)] text-[var(--bg-app)] shadow-md"
                  : "bg-[var(--bg-surface)] text-[var(--accent-blue)] border border-[var(--border-color)]"
              }`}
            >
              <FileText className="w-7 h-7" />
            </div>
            <h2 className="text-base md:text-lg font-bold text-[var(--text-highlight)]">
              Append to Current File
            </h2>
            <p className="text-xs text-[var(--text-muted)] text-center mt-1 max-w-xs">
              Inserts file text content at cursor position in{" "}
              <span className="text-[var(--text-main)] font-semibold">
                &quot;{activeFileName || "current file"}&quot;
              </span>
            </p>
            <span className="mt-3 text-[0.625rem] uppercase tracking-wider font-semibold px-2 py-0.5 rounded-full bg-[var(--accent-blue)]/20 text-[var(--accent-blue)]">
              Insert at Cursor
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
