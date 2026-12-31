import React, { useEffect, useRef } from "react";
import { Loader2, X } from "lucide-react";
import { MODAL_LAYOUT } from "../constants/modal";
import { Z_INDEX } from "../../core/constants/zIndex";
import { lockDocumentScroll } from "../utils/scrollLock";
import { InsideModalFrameContext } from "./modalFrameContext";

export type ModalLoadingVariant = "spinner" | "sidebar" | "list";

export interface ModalFrameProps {
  onClose: () => void;
  maxWidthClass?: string;
  containerHeightClass?: string;
  zIndex?: number;
  children: React.ReactNode;
}

export const ModalFrame: React.FC<ModalFrameProps> = ({
  onClose,
  maxWidthClass = "max-w-3xl",
  containerHeightClass = MODAL_LAYOUT.CONTAINER_HEIGHT_CLASSES,
  zIndex = Z_INDEX.MODAL_BASE,
  children,
}) => {
  const backdropRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  useEffect(() => lockDocumentScroll(), []);

  useEffect(() => {
    const backdrop = backdropRef.current;
    if (!backdrop) return;
    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
    };
    backdrop.addEventListener("wheel", handleWheel, { passive: false });
    return () => backdrop.removeEventListener("wheel", handleWheel);
  }, []);

  return (
    <InsideModalFrameContext.Provider value={true}>
      <div
        role="dialog"
        aria-modal="true"
        style={{ zIndex }}
        className="fixed inset-0 flex items-center justify-center bg-black/60 backdrop-blur-xs animate-fade-in p-3 md:p-6 overscroll-contain"
      >
        <div ref={backdropRef} className="fixed inset-0" onClick={onClose} />

        <div
          className={`relative z-10 bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-md shadow-xl w-full ${maxWidthClass} flex flex-col ${containerHeightClass} overflow-hidden`}
          onClick={(e) => e.stopPropagation()}
        >
          {children}
        </div>
      </div>
    </InsideModalFrameContext.Provider>
  );
};

const SidebarSkeleton: React.FC = () => (
  <div className="flex-1 flex overflow-hidden animate-pulse" aria-hidden="true">
    <div className="hidden md:flex w-44 bg-[var(--bg-app)]/60 border-r border-[var(--border-subtle)] p-2 flex-col gap-1.5 shrink-0">
      <div className="h-2.5 w-16 rounded bg-[var(--bg-control)] mx-2.5 mt-1 mb-1" />
      {Array.from({ length: 5 }).map((_, i) => (
        <div
          key={`nav-a-${i}`}
          className="h-7 w-full rounded-sm bg-[var(--bg-control)]/70"
        />
      ))}
      <div className="h-2.5 w-20 rounded bg-[var(--bg-control)] mx-2.5 mt-3 mb-1" />
      {Array.from({ length: 3 }).map((_, i) => (
        <div
          key={`nav-b-${i}`}
          className="h-7 w-full rounded-sm bg-[var(--bg-control)]/70"
        />
      ))}
    </div>

    <div className="flex-1 p-5 space-y-5 bg-[var(--bg-modal-pane)] overflow-hidden">
      <div className="space-y-2">
        <div className="h-4 w-36 rounded bg-[var(--bg-control)]" />
        <div className="h-3 w-64 max-w-full rounded bg-[var(--bg-control)]/60" />
      </div>
      {Array.from({ length: 4 }).map((_, i) => (
        <div
          key={`row-${i}`}
          className="flex items-center justify-between gap-4 py-2 border-b border-[var(--border-subtle)]"
        >
          <div className="space-y-1.5 flex-1">
            <div className="h-3.5 w-40 rounded bg-[var(--bg-control)]" />
            <div className="h-2.5 w-56 max-w-full rounded bg-[var(--bg-control)]/60" />
          </div>
          <div className="h-6 w-20 rounded bg-[var(--bg-control)]/80 shrink-0" />
        </div>
      ))}
    </div>
  </div>
);

const ListSkeleton: React.FC = () => (
  <div className="flex-1 flex flex-col overflow-hidden animate-pulse" aria-hidden="true">
    <div className="px-5 py-3 border-b border-[var(--border-subtle)] bg-[var(--bg-modal-pane)] space-y-2.5 shrink-0">
      <div className="h-8 w-full rounded-sm bg-[var(--bg-control)]/70" />
      <div className="flex items-center gap-1.5 overflow-hidden">
        {Array.from({ length: 5 }).map((_, i) => (
          <div
            key={`pill-${i}`}
            className="h-6 w-14 rounded-sm bg-[var(--bg-control)]/70 shrink-0"
          />
        ))}
      </div>
    </div>
    <div className="flex-1 p-4 space-y-2 bg-[var(--bg-modal-pane)] overflow-hidden">
      {Array.from({ length: 8 }).map((_, i) => (
        <div
          key={`item-${i}`}
          className="flex items-center justify-between gap-4 px-3 py-2 rounded-sm border border-[var(--border-subtle)]"
        >
          <div className="space-y-1.5 flex-1">
            <div className="h-3.5 w-44 rounded bg-[var(--bg-control)]" />
            <div className="h-2.5 w-64 max-w-full rounded bg-[var(--bg-control)]/60" />
          </div>
          <div className="h-6 w-20 rounded-sm bg-[var(--bg-control)]/80 shrink-0" />
        </div>
      ))}
    </div>
  </div>
);

export interface ModalLoadingBodyProps {
  title: string;
  variant?: ModalLoadingVariant;
  showFooter?: boolean;
  onClose?: () => void;
}

/**
 * Inner header + skeleton/spinner body + optional footer rendered inside a
 * persistent ModalFrame while a lazy modal chunk is resolving.
 */
export const ModalLoadingBody: React.FC<ModalLoadingBodyProps> = ({
  title,
  variant = "spinner",
  showFooter = true,
  onClose,
}) => (
  <div aria-busy="true" aria-label={`Loading ${title}`} className="flex-1 flex flex-col min-h-0">
    <div className="px-5 py-3 border-b border-[var(--border-color)] flex items-center justify-between bg-[var(--bg-toolbar)] shrink-0">
      <div className="flex items-center gap-2.5 min-w-0">
        <Loader2 className="w-4 h-4 animate-spin text-[var(--accent)] shrink-0" />
        <h2 className="text-sm font-semibold text-[var(--text-highlight)] truncate">
          {title}
        </h2>
      </div>

      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded hover:bg-[var(--bg-tab-hover)] text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors cursor-pointer"
          title="Close (Esc)"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>

    <div className="flex-1 overflow-hidden flex flex-col min-h-0">
      {variant === "sidebar" ? (
        <SidebarSkeleton />
      ) : variant === "list" ? (
        <ListSkeleton />
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center gap-2.5 bg-[var(--bg-modal-pane)] text-xs text-[var(--text-muted)]">
          <Loader2 className="w-5 h-5 animate-spin text-[var(--accent)]" />
          <span>Loading {title}...</span>
        </div>
      )}
    </div>

    {showFooter && (
      <div
        className="px-5 py-3 border-t border-[var(--border-color)] bg-[var(--bg-toolbar)] flex items-center justify-between text-xs shrink-0"
        aria-hidden="true"
      >
        <div className="h-4 w-24 rounded bg-[var(--bg-control)]/70 animate-pulse" />
        <div className="h-7 w-16 rounded-sm bg-[var(--bg-control)]/80 animate-pulse" />
      </div>
    )}
  </div>
);
