import React, { useEffect, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import type { ReactNode } from "react";
import { Z_INDEX } from "../../core/constants/zIndex";
import {
  useIsMobileViewport,
  useIsTouchInput,
} from "../hooks/useViewportMode";
import { DropdownContext } from "./dropdownContext";
import {
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSeparator,
  DropdownSubScopeProvider,
} from "./dropdown/DropdownMenuItems";
import type {
  DropdownMenuItemProps,
  DropdownMenuSubProps,
} from "./dropdown/DropdownMenuItems";
import { MobilePopupSurface } from "./dropdown/MobilePopupSurface";

/**
 * Props for the ContextMenu component.
 */
export interface ContextMenuProps {
  /** Target X coordinate on the screen (e.g. from `e.clientX` or touch event). */
  x: number;
  /** Target Y coordinate on the screen (e.g. from `e.clientY` or touch event). */
  y: number;
  /** Callback fired when the context menu is requested to close (backdrop click, escape key, item selection). */
  onClose: () => void;
  /** Menu items, submenus, and separators (`ContextMenu.Item`, `ContextMenu.Sub`, `ContextMenu.Separator`). */
  children: ReactNode;
  /** When true, items without an icon render an empty spacer matching the icon width for neat vertical alignment. */
  alignGutter?: boolean;
  /** Optional header title rendered inside the mobile bottom sheet. */
  mobileTitle?: string;
  /** Custom CSS class names applied to the context menu popup. */
  className?: string;
}

/**
 * Generic Context Menu component for right-click / long-press interactions.
 *
 * - **Desktop**: Viewport-clamped floating menu at `(x, y)` with auto-flipping flyout submenus.
 * - **Mobile (<768px)**: Thumb-friendly bottom sheet via `MobilePopupSurface` with swipe-to-dismiss,
 *   exclusive accordion submenus, and a 250ms dismiss guard after long-press release.
 */
export const ContextMenu: React.FC<ContextMenuProps> & {
  Item: React.FC<DropdownMenuItemProps>;
  Sub: React.FC<DropdownMenuSubProps>;
  Separator: React.FC<{ className?: string }>;
} = ({
  x,
  y,
  onClose,
  children,
  alignGutter = false,
  mobileTitle,
  className = "",
}) => {
  const menuRef = useRef<HTMLDivElement>(null);
  const mountTimeRef = useRef(0);
  const isMobile = useIsMobileViewport();
  const isTouchInput = useIsTouchInput();

  const close = useCallback(() => {
    onClose();
  }, [onClose]);

  useEffect(() => {
    mountTimeRef.current = Date.now();

    const handleClickOutside = (e: MouseEvent | PointerEvent) => {
      if (isMobile) return;
      if (Date.now() - mountTimeRef.current < 250) {
        return;
      }
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        close();
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        close();
      }
    };

    window.addEventListener("pointerdown", handleClickOutside);
    window.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleKeyDown, true);
    return () => {
      window.removeEventListener("pointerdown", handleClickOutside);
      window.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleKeyDown, true);
    };
  }, [close, isMobile]);

  const safeX = Number.isFinite(x) ? x : 16;
  const safeY = Number.isFinite(y) ? y : 16;
  const menuWidth = 210;
  const menuHeight = 360;
  const posX = Math.max(12, Math.min(safeX, window.innerWidth - menuWidth - 12));
  const posY = Math.max(
    12,
    Math.min(safeY, window.innerHeight - menuHeight - 12),
  );

  return createPortal(
    <DropdownContext.Provider
      value={{
        isOpen: true,
        close,
        isMobile,
        isTouchInput,
        mobilePresentation: isMobile ? "sheet" : "anchored",
        alignGutter,
      }}
    >
      {isMobile ? (
        <MobilePopupSurface
          variant="sheet"
          backdrop="dim"
          title={mobileTitle}
          onClose={close}
          panelRef={menuRef}
          dismissGuardMs={250}
          className={className}
        >
          <DropdownSubScopeProvider>{children}</DropdownSubScopeProvider>
        </MobilePopupSurface>
      ) : (
        <>
          <div
            style={{ zIndex: Z_INDEX.DROPDOWN_PORTAL }}
            className="fixed inset-0 select-none bg-transparent"
            onPointerDown={(e) => {
              if (Date.now() - mountTimeRef.current < 250) return;
              e.stopPropagation();
              close();
            }}
            onContextMenu={(e) => {
              e.preventDefault();
              e.stopPropagation();
              close();
            }}
          />

          <div
            ref={menuRef}
            role="menu"
            style={{
              position: "fixed",
              top: posY,
              left: posX,
              zIndex: Z_INDEX.DROPDOWN_PORTAL + 1,
              borderColor: "var(--border-popover)",
              boxShadow: "var(--shadow-popover)",
            }}
            className={`w-52 py-1 bg-[var(--bg-surface)] border rounded-md select-none backdrop-blur-md animate-fade-in text-xs ${className}`}
            onClick={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
          >
            <DropdownSubScopeProvider>{children}</DropdownSubScopeProvider>
          </div>
        </>
      )}
    </DropdownContext.Provider>,
    document.body,
  );
};

ContextMenu.Item = DropdownMenuItem;
ContextMenu.Sub = DropdownMenuSub;
ContextMenu.Separator = DropdownMenuSeparator;

export default ContextMenu;
