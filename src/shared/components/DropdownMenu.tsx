import {
  useState,
  useRef,
  useEffect,
  useCallback,
  useId,
} from "react";
import { createPortal } from "react-dom";
import type { ReactNode } from "react";
import { Z_INDEX } from "../../core/constants/zIndex";
import {
  useIsMobileViewport,
  useIsTouchInput,
} from "../hooks/useViewportMode";
import {
  DropdownContext,
  DropdownGroupContext,
  useDropdownGroup,
  type DropdownContextValue,
  type MobileBackdropStyle,
  type MobilePopupPresentation,
} from "./dropdownContext";
import {
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownSubScopeProvider,
  type DropdownMenuItemProps,
  type DropdownMenuSubProps,
} from "./dropdown/DropdownMenuItems";
import { MobilePopupSurface } from "./dropdown/MobilePopupSurface";

export type {
  DropdownContextValue,
  DropdownMenuItemProps,
  DropdownMenuSubProps,
  MobileBackdropStyle,
  MobilePopupPresentation,
};
export {
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuLabel,
  DropdownMenuSeparator,
};

/**
 * Props for the root DropdownMenu component.
 */
export interface DropdownMenuProps {
  /** Menu items, submenus, and separators rendered inside the dropdown. */
  children: ReactNode;
  /** Trigger element (button, icon, etc.) that opens/toggles the menu on click. */
  trigger: ReactNode;
  /** Alignment of the dropdown popup relative to the trigger element. Defaults to 'left'. */
  align?: "left" | "right";
  /** When true, items without an icon render an empty spacer matching the icon width for neat vertical alignment. */
  alignGutter?: boolean;
  /** Custom CSS classes passed to the dropdown container. */
  className?: string;
  /** Optional CSS classes for the root trigger container (defaults to `inline-block`). */
  containerClassName?: string;
  /** Optional CSS classes for the inner clickable trigger wrapper. */
  triggerWrapperClassName?: string;
  /**
   * When true, constrains popup height to available viewport space (or `maxHeight`)
   * and enables vertical scrolling on desktop. On mobile, menus are always height-constrained
   * and scrollable regardless of this flag.
   */
  scrollable?: boolean;
  /** Optional maximum popup height in pixels when `scrollable` is true (or on mobile anchored mode). */
  maxHeight?: number;
  /** When true, opens the menu on desktop hover without requiring a click. Disabled automatically on touch devices. */
  openOnHover?: boolean;
  /**
   * Strategy for presenting the menu on mobile viewports (<768px):
   * - `"anchored"` (default): Viewport-clamped popover next to the trigger (auto max-height & scroll).
   * - `"sheet"`: Thumb-friendly bottom sheet with swipe-to-dismiss and safe-area inset.
   * - `"dialog"`: Top-centered modal card with backdrop isolation.
   */
  mobilePresentation?: MobilePopupPresentation;
  /** Optional header title rendered inside mobile `sheet` / `dialog` surfaces. */
  mobileTitle?: string;
  /**
   * Backdrop style for mobile `sheet` / `dialog` surfaces:
   * - `"dim"` (default): Dark translucent backdrop with subtle blur.
   * - `"light"`: Light tint without blur so live previews remain clearly visible.
   */
  mobileBackdrop?: MobileBackdropStyle;
  /**
   * @deprecated Prefer `mobilePresentation="dialog"` or `mobilePresentation="sheet"`.
   * Kept for backward compatibility; maps to `"dialog"` when `mobilePresentation` is omitted.
   */
  topDialogOnMobile?: boolean;
}

/**
 * Generic Dropdown Menu component with compound components (`Item`, `Sub`, `Label`, `Separator`, `Group`).
 *
 * Adapts automatically across desktop and mobile/touch:
 * - Desktop: Hover-intent anchored portals with auto-flipping horizontal flyouts.
 * - Mobile / Touch: Disables hover triggers, enlarges touch targets, hides keybinding hints,
 *   enforces exclusive accordions, and delegates `sheet` / `dialog` surfaces to `MobilePopupSurface`.
 */
export function DropdownMenu({
  children,
  trigger,
  align = "left",
  alignGutter = false,
  className = "",
  containerClassName = "inline-block",
  triggerWrapperClassName = "",
  scrollable = false,
  maxHeight,
  openOnHover = false,
  mobilePresentation,
  mobileTitle,
  mobileBackdrop = "dim",
  topDialogOnMobile = false,
}: DropdownMenuProps) {
  const menuId = useId();
  const group = useDropdownGroup();
  const [internalOpen, setInternalOpen] = useState(false);
  const isMobile = useIsMobileViewport();
  const isTouchInput = useIsTouchInput();
  const hoverTimerRef = useRef<number | null>(null);
  const openedByHoverAtRef = useRef<number>(0);

  const resolvedMobilePresentation: MobilePopupPresentation =
    mobilePresentation ?? (topDialogOnMobile ? "dialog" : "anchored");

  const useMobileOverlay =
    isMobile &&
    (resolvedMobilePresentation === "sheet" ||
      resolvedMobilePresentation === "dialog");

  const isOpen = group ? group.activeMenuId === menuId : internalOpen;
  const hoverEnabled =
    (openOnHover || Boolean(group?.openOnHover)) && !isMobile && !isTouchInput;

  const [menuPos, setMenuPos] = useState<{
    top?: number;
    bottom?: number;
    left?: number;
    right?: number;
    maxHeight?: number;
  } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const clearHoverTimer = useCallback(() => {
    if (hoverTimerRef.current !== null) {
      window.clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearHoverTimer, [clearHoverTimer]);

  const setOpen = useCallback(
    (next: boolean) => {
      clearHoverTimer();
      group?.cancelClose();
      if (group) {
        group.setActiveMenuId(next ? menuId : null);
      } else {
        setInternalOpen(next);
      }
    },
    [group, menuId, clearHoverTimer],
  );

  const close = useCallback(() => setOpen(false), [setOpen]);

  const handleHoverEnter = useCallback(() => {
    if (!hoverEnabled) return;
    clearHoverTimer();
    if (!isOpen) {
      openedByHoverAtRef.current = Date.now();
    }
    if (group) {
      group.cancelClose();
      group.setActiveMenuId(menuId);
    } else {
      setInternalOpen(true);
    }
  }, [hoverEnabled, isOpen, clearHoverTimer, group, menuId]);

  const handleHoverLeave = useCallback(() => {
    if (!hoverEnabled) return;
    if (group) {
      group.scheduleClose(menuId);
    } else {
      clearHoverTimer();
      hoverTimerRef.current = window.setTimeout(() => {
        setInternalOpen(false);
      }, 140);
    }
  }, [hoverEnabled, group, menuId, clearHoverTimer]);

  const shouldConstrainHeight = scrollable || isMobile;

  const updatePosition = useCallback(() => {
    if (!containerRef.current) return;

    const rect = containerRef.current.getBoundingClientRect();
    const isRight = align === "right";
    const viewportMargin = 8;
    const spaceBelow = window.innerHeight - rect.bottom - viewportMargin;
    const spaceAbove = rect.top - viewportMargin;
    const shouldFlipUp = spaceBelow < 220 && spaceAbove > spaceBelow;
    const availableHeight = shouldFlipUp ? spaceAbove : spaceBelow;

    setMenuPos({
      top: shouldFlipUp ? undefined : rect.bottom + 2,
      bottom: shouldFlipUp ? window.innerHeight - rect.top + 2 : undefined,
      left: isRight
        ? undefined
        : Math.max(4, Math.min(rect.left, window.innerWidth - 240)),
      right: isRight ? Math.max(4, window.innerWidth - rect.right) : undefined,
      maxHeight: shouldConstrainHeight
        ? Math.max(
            120,
            maxHeight ? Math.min(maxHeight, availableHeight) : availableHeight,
          )
        : undefined,
    });
  }, [align, shouldConstrainHeight, maxHeight]);

  useEffect(() => {
    if (!isOpen || useMobileOverlay) return;

    updatePosition();
    const handleScroll = (e: Event) => {
      const target = e.target as Node | null;
      if (menuRef.current && target && menuRef.current.contains(target)) {
        return;
      }
      close();
    };

    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", handleScroll, true);
    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", handleScroll, true);
    };
  }, [isOpen, useMobileOverlay, updatePosition, close]);

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (e: MouseEvent | PointerEvent) => {
      if (useMobileOverlay) return;
      const target = e.target as Node;
      if (
        containerRef.current &&
        !containerRef.current.contains(target) &&
        menuRef.current &&
        !menuRef.current.contains(target)
      ) {
        close();
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        close();
      }
    };

    document.addEventListener("pointerdown", handleClickOutside);
    window.addEventListener("keydown", handleKeyDown, true);
    return () => {
      document.removeEventListener("pointerdown", handleClickOutside);
      window.removeEventListener("keydown", handleKeyDown, true);
    };
  }, [isOpen, close, useMobileOverlay]);

  const contextValue: DropdownContextValue = {
    isOpen,
    close,
    isMobile,
    isTouchInput,
    mobilePresentation: resolvedMobilePresentation,
    alignGutter,
  };

  return (
    <DropdownContext.Provider value={contextValue}>
      <div
        ref={containerRef}
        className={`relative text-left shrink-0 ${containerClassName}`}
        onMouseEnter={handleHoverEnter}
        onMouseLeave={handleHoverLeave}
      >
        <div
          role="button"
          tabIndex={0}
          onClick={() => {
            if (
              isOpen &&
              hoverEnabled &&
              Date.now() - openedByHoverAtRef.current < 350
            ) {
              return;
            }
            setOpen(!isOpen);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setOpen(!isOpen);
            } else if (e.key === "Escape") {
              close();
            }
          }}
          className={`cursor-pointer select-none ${triggerWrapperClassName}`}
        >
          {trigger}
        </div>

        {isOpen &&
          (useMobileOverlay || menuPos) &&
          createPortal(
            useMobileOverlay ? (
              <MobilePopupSurface
                variant={
                  resolvedMobilePresentation === "dialog" ? "dialog" : "sheet"
                }
                backdrop={mobileBackdrop}
                title={mobileTitle}
                onClose={close}
                panelRef={menuRef}
                className={className}
              >
                <DropdownSubScopeProvider>{children}</DropdownSubScopeProvider>
              </MobilePopupSurface>
            ) : (
              <>
                {isMobile && (
                  <div
                    aria-hidden="true"
                    data-mobile-anchored-backdrop="true"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                    }}
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      close();
                    }}
                    style={{ zIndex: Z_INDEX.DROPDOWN_PORTAL - 1 }}
                    className="fixed inset-0 bg-transparent touch-none select-none"
                  />
                )}
                <div
                  ref={menuRef}
                  role="menu"
                  onMouseEnter={handleHoverEnter}
                  onMouseLeave={handleHoverLeave}
                  style={{
                    position: "fixed",
                    top: menuPos?.top,
                    bottom: menuPos?.bottom,
                    left: menuPos?.left,
                    right: menuPos?.right,
                    maxHeight: menuPos?.maxHeight,
                    zIndex: Z_INDEX.DROPDOWN_PORTAL,
                    borderColor: "var(--border-popover)",
                    boxShadow: "var(--shadow-popover)",
                  }}
                  className={`min-w-[190px] max-w-[calc(100vw-16px)] py-1 bg-[var(--bg-surface)] border rounded-md backdrop-blur-md animate-fade-in ${
                    shouldConstrainHeight
                      ? "overflow-y-auto overscroll-contain scrollbar-thin "
                      : ""
                  }${className}`}
                >
                  <DropdownSubScopeProvider>{children}</DropdownSubScopeProvider>
                </div>
              </>
            ),
            document.body,
          )}
      </div>
    </DropdownContext.Provider>
  );
}

export interface DropdownGroupProps {
  children: ReactNode;
  /** When true, desktop menus in this group open on hover and hand off smoothly to siblings. */
  openOnHover?: boolean;
}

export function DropdownGroup({
  children,
  openOnHover = false,
}: DropdownGroupProps) {
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  const cancelClose = useCallback(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const scheduleClose = useCallback(
    (id: string) => {
      cancelClose();
      closeTimerRef.current = window.setTimeout(() => {
        setActiveMenuId((current) => (current === id ? null : current));
      }, 140);
    },
    [cancelClose],
  );

  useEffect(() => cancelClose, [cancelClose]);

  return (
    <DropdownGroupContext.Provider
      value={{
        openOnHover,
        activeMenuId,
        setActiveMenuId,
        scheduleClose,
        cancelClose,
      }}
    >
      {children}
    </DropdownGroupContext.Provider>
  );
}

export interface DropdownMenuSurfaceProps {
  children: ReactNode;
  onClose: () => void;
  alignGutter?: boolean;
  mobilePresentation?: MobilePopupPresentation;
}

/**
 * Provides DropdownMenu context & exclusive-accordion scoping inside standalone
 * surfaces (e.g. `MobileNavigationDrawer`) so shared `*MenuItems` components
 * can be reused without importing internal context modules.
 */
export function DropdownMenuSurface({
  children,
  onClose,
  alignGutter = false,
  mobilePresentation = "sheet",
}: DropdownMenuSurfaceProps) {
  const isMobile = useIsMobileViewport();
  const isTouchInput = useIsTouchInput();

  const contextValue: DropdownContextValue = {
    isOpen: true,
    close: onClose,
    isMobile,
    isTouchInput,
    mobilePresentation,
    alignGutter,
  };

  return (
    <DropdownContext.Provider value={contextValue}>
      <DropdownSubScopeProvider>{children}</DropdownSubScopeProvider>
    </DropdownContext.Provider>
  );
}

DropdownMenu.Item = DropdownMenuItem;
DropdownMenu.Sub = DropdownMenuSub;
DropdownMenu.Label = DropdownMenuLabel;
DropdownMenu.Separator = DropdownMenuSeparator;
DropdownMenu.Group = DropdownGroup;
DropdownMenu.Surface = DropdownMenuSurface;

export default DropdownMenu;
