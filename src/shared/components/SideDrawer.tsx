import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { ReactNode } from "react";
import { Z_INDEX } from "../../core/constants/zIndex";
import { useSwipeToDismiss } from "../hooks/useSwipeToDismiss";
import { useIsMobileViewport } from "../hooks/useViewportMode";
import { lockDocumentScroll } from "../utils/scrollLock";

export interface SideDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  side: "left" | "right";
  ariaLabel: string;
  header?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  widthClassName?: string;
  /**
   * Whether swiping horizontally inside the scrollable body dismisses the drawer.
   * Disable when the drawer body hosts its own horizontal drag gestures (e.g. `@dnd-kit` tabs).
   */
  swipeContent?: boolean;
  /** When true (default), auto-closes when viewport crosses to desktop (`>= 768px`). */
  mobileOnly?: boolean;
  className?: string;
}

/**
 * Reusable portal-based slide-over drawer primitive.
 * Handles scroll locking, Escape dismissal, backdrop dismissal, safe-area padding,
 * optional directional swipe-to-dismiss, and automatic close on desktop resize.
 */
export const SideDrawer: React.FC<SideDrawerProps> = ({
  isOpen,
  onClose,
  side,
  ariaLabel,
  header,
  footer,
  children,
  widthClassName = "w-80 max-w-[85vw]",
  swipeContent = true,
  mobileOnly = true,
  className = "",
}) => {
  const isMobile = useIsMobileViewport();
  const [prevOpen, setPrevOpen] = useState(isOpen);
  const [isRendered, setIsRendered] = useState(isOpen);
  if (isOpen !== prevOpen) {
    setPrevOpen(isOpen);
    if (isOpen) {
      setIsRendered(true);
    }
  }
  const isClosing = isRendered && !isOpen;

  useEffect(() => {
    if (!isClosing) return;
    const timer = window.setTimeout(() => setIsRendered(false), 180);
    return () => window.clearTimeout(timer);
  }, [isClosing]);

  // Auto-close mobile-only drawers when resizing to desktop so scroll locks never orphan.
  useEffect(() => {
    if (isOpen && mobileOnly && !isMobile) {
      onClose();
    }
  }, [isOpen, mobileOnly, isMobile, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    return lockDocumentScroll();
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  const swipe = useSwipeToDismiss({
    enabled: isOpen,
    direction: side,
    onDismiss: onClose,
  });

  if (!isRendered) return null;

  const isLeft = side === "left";
  const dragStyle: React.CSSProperties = {
    zIndex: Z_INDEX.DRAWER + 1,
    transform: swipe.offsetX !== 0 ? `translateX(${swipe.offsetX}px)` : undefined,
    transition:
      swipe.isDragging || swipe.prefersReducedMotion
        ? "none"
        : "transform 200ms cubic-bezier(0.16, 1, 0.3, 1)",
  };

  return createPortal(
    <div
      className={`fixed inset-0 flex select-none ${
        isLeft ? "justify-start" : "justify-end"
      } ${mobileOnly ? "md:hidden" : ""} ${isClosing ? "pointer-events-none" : ""}`}
      style={{ zIndex: Z_INDEX.DRAWER }}
    >
      {/* Backdrop */}
      <div
        aria-hidden="true"
        data-side-drawer-backdrop="true"
        onClick={onClose}
        className={`fixed inset-0 bg-black/50 backdrop-blur-[2px] ${
          isClosing ? "animate-fade-out" : "animate-fade-in"
        }`}
      />

      {/* Drawer Panel */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel}
        data-side-drawer={side}
        style={dragStyle}
        className={`relative h-full ${widthClassName} bg-[var(--bg-toolbar)] ${
          isLeft
            ? `border-r ${isClosing ? "animate-drawer-out-left" : "animate-drawer-left"}`
            : `border-l ${isClosing ? "animate-drawer-out-right" : "animate-drawer-right"}`
        } border-[var(--border-color)] flex flex-col shadow-2xl pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] ${className}`}
      >
        {header && (
          <div {...swipe.handleProps} className="shrink-0">
            {header}
          </div>
        )}

        <div
          {...(swipeContent ? swipe.contentProps : {})}
          className="flex-1 min-h-0 flex flex-col overflow-hidden"
        >
          {children}
        </div>

        {footer && <div className="shrink-0">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
};

export default SideDrawer;
