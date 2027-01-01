import React, { useEffect, useRef, useState } from "react";
import type { ReactNode, RefObject } from "react";
import { X } from "lucide-react";
import { Z_INDEX } from "../../../core/constants/zIndex";
import { useSwipeToDismiss } from "../../hooks/useSwipeToDismiss";
import { lockDocumentScroll } from "../../utils/scrollLock";
import type { MobileBackdropStyle } from "../dropdownContext";

export interface MobilePopupSurfaceProps {
  /** Controls visibility with enter/exit animation. Defaults to `true` for conditionally-mounted callers. */
  isOpen?: boolean;
  variant: "sheet" | "dialog";
  backdrop?: MobileBackdropStyle;
  title?: string;
  onClose: () => void;
  children: ReactNode;
  className?: string;
  panelRef?: RefObject<HTMLDivElement | null>;
  /**
   * Ignores backdrop dismissal for this many milliseconds after mount.
   * Useful for ContextMenu to prevent synthetic pointer events after long-press release.
   */
  dismissGuardMs?: number;
}

/**
 * Shared mobile overlay surface for `DropdownMenu` and `ContextMenu`.
 * Supports:
 * - `sheet`: Thumb-friendly bottom sheet with swipe-to-dismiss, safe-area inset, and optional light (no-blur) backdrop for live previews.
 * - `dialog`: Top-centered modal menu card with backdrop isolation.
 */
export const MobilePopupSurface: React.FC<MobilePopupSurfaceProps> = ({
  isOpen = true,
  variant,
  backdrop = "dim",
  title,
  onClose,
  children,
  className = "",
  panelRef,
  dismissGuardMs = 0,
}) => {
  const internalRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const mountTimeRef = useRef(0);

  const [prevOpen, setPrevOpen] = useState(isOpen);
  const [isRendered, setIsRendered] = useState(isOpen);
  if (isOpen !== prevOpen) {
    setPrevOpen(isOpen);
    if (isOpen) {
      setIsRendered(true);
    }
  }
  const isClosing = isRendered && !isOpen;

  const isSheet = variant === "sheet";
  const isLightBackdrop = backdrop === "light";

  useEffect(() => {
    if (!isClosing) return;
    const timer = window.setTimeout(() => setIsRendered(false), 180);
    return () => window.clearTimeout(timer);
  }, [isClosing]);

  useEffect(() => {
    if (!isOpen) return;
    mountTimeRef.current = Date.now();
    return lockDocumentScroll();
  }, [isOpen]);

  const swipe = useSwipeToDismiss({
    enabled: isSheet && isOpen,
    onDismiss: onClose,
    scrollContainerRef: scrollRef,
  });

  if (!isRendered) return null;

  const isDismissGuarded = () =>
    dismissGuardMs > 0 && Date.now() - mountTimeRef.current < dismissGuardMs;

  const setRefs = (node: HTMLDivElement | null) => {
    internalRef.current = node;
    if (panelRef) {
      panelRef.current = node;
    }
  };

  const backdropClass = isLightBackdrop
    ? "bg-black/20"
    : "bg-black/45 backdrop-blur-[2px]";

  const sheetMaxHeight = isLightBackdrop ? "max-h-[62dvh]" : "max-h-[78dvh]";

  const dragStyle: React.CSSProperties | undefined =
    isSheet && !isClosing
      ? {
          transform:
            swipe.offsetY > 0 ? `translateY(${swipe.offsetY}px)` : undefined,
          transition:
            swipe.isDragging || swipe.prefersReducedMotion
              ? "none"
              : "transform 200ms cubic-bezier(0.16, 1, 0.3, 1)",
        }
      : undefined;

  return (
    <>
      <div
        aria-hidden="true"
        data-mobile-popup-backdrop="true"
        onPointerDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
        }}
        onMouseDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
        }}
        onTouchStart={(e) => {
          e.stopPropagation();
        }}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (isClosing || isDismissGuarded()) return;
          onClose();
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (isClosing || isDismissGuarded()) return;
          onClose();
        }}
        style={{ zIndex: Z_INDEX.DROPDOWN_PORTAL }}
        className={`fixed inset-0 ${backdropClass} ${
          isClosing ? "animate-fade-out pointer-events-none" : "animate-fade-in"
        } touch-none select-none`}
      />

      <div
        ref={setRefs}
        role={isClosing ? undefined : "menu"}
        aria-hidden={isClosing || undefined}
        inert={isClosing ? true : undefined}
        data-mobile-popup-variant={variant}
        style={{
          zIndex: Z_INDEX.DROPDOWN_PORTAL + 1,
          borderColor: "var(--border-popover)",
          boxShadow: "var(--shadow-popover)",
          ...dragStyle,
        }}
        onClick={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
        className={
          isSheet
            ? `fixed inset-x-0 bottom-0 mx-auto w-full max-w-[540px] ${sheetMaxHeight} flex flex-col bg-[var(--bg-surface)] border-t border-x rounded-t-2xl overflow-hidden ${
                isClosing ? "animate-sheet-down pointer-events-none" : "animate-sheet-up"
              } pb-[max(0.75rem,env(safe-area-inset-bottom))] ${className}`
            : `fixed top-11 left-1/2 -translate-x-1/2 w-[calc(100vw-32px)] max-w-[360px] max-h-[80dvh] flex flex-col bg-[var(--bg-surface)] border rounded-xl overflow-hidden backdrop-blur-md ${
                isClosing ? "animate-fade-out pointer-events-none" : "animate-fade-in"
              } ${className}`
        }
      >
        {(isSheet || title) && (
          <div
            {...(isSheet ? swipe.handleProps : {})}
            className={`shrink-0 select-none ${
              isSheet ? "touch-none cursor-grab active:cursor-grabbing" : ""
            } ${title ? "border-b border-[var(--border-subtle)]" : ""}`}
          >
            {isSheet && (
              <div
                aria-hidden="true"
                className="flex justify-center pt-2.5 pb-1"
              >
                <span className="w-9 h-1 rounded-full bg-[var(--border-color)]" />
              </div>
            )}
            {title && (
              <div className="flex items-center justify-between gap-2 px-4 py-2">
                <span className="text-xs font-semibold text-[var(--text-highlight)] truncate">
                  {title}
                </span>
                <button
                  type="button"
                  aria-label="Close menu"
                  onClick={(e) => {
                    e.stopPropagation();
                    onClose();
                  }}
                  className="p-1.5 -mr-1.5 rounded-full text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-tab-hover)] active:bg-[var(--bg-tab-hover)] transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        )}

        <div
          ref={scrollRef}
          {...(isSheet ? swipe.contentProps : {})}
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain py-1.5 scrollbar-thin"
        >
          {children}
        </div>
      </div>
    </>
  );
};
