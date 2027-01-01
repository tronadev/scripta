import React, {
  useState,
  useRef,
  useEffect,
  useLayoutEffect,
  useCallback,
  useId,
} from "react";
import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import type { CommandId } from "../../../core/commands/types";
import { KeybindingHint } from "../../../features/settings/components/KeybindingHint";
import {
  DropdownContext,
  DropdownSubScopeContext,
  useDropdown,
  useDropdownSubScope,
} from "../dropdownContext";

/**
 * Provides an exclusive-accordion scope for sibling `DropdownMenuSub` items on mobile/touch.
 */
export const DropdownSubScopeProvider: React.FC<{ children: ReactNode }> = ({
  children,
}) => {
  const [openSubId, setOpenSubId] = useState<string | null>(null);
  return (
    <DropdownSubScopeContext.Provider value={{ openSubId, setOpenSubId }}>
      {children}
    </DropdownSubScopeContext.Provider>
  );
};

/**
 * Props for standard menu items inside DropdownMenu or ContextMenu.
 */
export interface DropdownMenuItemProps {
  /** Primary label displayed for the item. Can be a string or a custom ReactNode. */
  label: ReactNode;
  /** Optional icon displayed before the label (recommended 14px-16px). */
  icon?: ReactNode;
  /** Optional metadata or keyboard shortcut string (e.g. ".svg", "2x") displayed on the right edge. */
  shortcut?: string;
  /** Optional registered CommandId to automatically lookup and display its active keybinding (hidden on touch/mobile). */
  commandId?: CommandId;
  /** Optional checkbox state: true shows a checkmark indicator, false reserves space or omits. */
  checked?: boolean;
  /** Optional active-selection highlight (accent tint + left indicator bar) without replacing the icon with a checkmark. */
  selected?: boolean;
  /** Whether the item is disabled. Disabled items are non-interactive with reduced opacity. */
  disabled?: boolean;
  /** Whether the item triggers a destructive action (styles text in red accent). */
  danger?: boolean;
  /** Optional native tooltip text on hover. */
  title?: string;
  /** Callback fired when the item is clicked/selected. Also automatically closes the parent menu unless resolved `closeOnSelect` is false. */
  onSelect?: () => void;
  /**
   * Whether clicking this item closes the menu tree.
   * Defaults to `false` for option/toggle items (`checked !== undefined`)
   * and `true` for action items (`checked === undefined`).
   */
  closeOnSelect?: boolean;
  /** Custom CSS class names for styling overrides. */
  className?: string;
}

/**
 * Props for nested submenus inside DropdownMenu or ContextMenu.
 *
 * Automatically adapts based on device / input capability:
 * - **Desktop**: Renders a floating flyout on hover with viewport auto-flipping (`flipLeft`, `flipTop`).
 * - **Mobile / Touch**: Renders an inline exclusive accordion panel on tap.
 */
export interface DropdownMenuSubProps {
  /** Label for the submenu trigger item. */
  label: ReactNode;
  /** Icon displayed next to the submenu trigger label. */
  icon?: ReactNode;
  /** Propagates vertical gutter alignment to nested child items. */
  alignGutter?: boolean;
  /** Whether the submenu trigger is disabled. */
  disabled?: boolean;
  /** Child menu items or nested submenus rendered inside this submenu. */
  children: ReactNode;
  /** Custom CSS class names. */
  className?: string;
}

function getItemSizingClass(
  isMobile: boolean,
  isTouchInput: boolean,
  mobilePresentation: string | undefined,
): string {
  if (isMobile) {
    if (mobilePresentation === "sheet" || mobilePresentation === "dialog") {
      return "px-4 py-2.5 min-h-[40px] text-[0.8125rem] active:bg-[var(--bg-tab-hover)]";
    }
    return "px-3 py-2 min-h-[36px] text-xs active:bg-[var(--bg-tab-hover)]";
  }
  if (isTouchInput) {
    return "px-3 py-2 min-h-[36px] text-xs active:bg-[var(--bg-tab-hover)]";
  }
  return "px-3 py-1.5 text-xs";
}

export const DropdownMenuItem: React.FC<DropdownMenuItemProps> = ({
  label,
  icon,
  shortcut,
  commandId,
  checked,
  selected = false,
  disabled = false,
  danger = false,
  title,
  onSelect,
  closeOnSelect,
  className = "",
}) => {
  const { close, alignGutter, isMobile, isTouchInput = false, mobilePresentation } =
    useDropdown();
  const shouldCloseOnSelect = closeOnSelect ?? checked === undefined;
  const hideKeybinding = isMobile || isTouchInput;
  const sizingClass = getItemSizingClass(
    isMobile,
    isTouchInput,
    mobilePresentation,
  );

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (disabled) return;
    onSelect?.();
    if (shouldCloseOnSelect) {
      close();
    }
  };

  return (
    <button
      role="menuitem"
      aria-current={selected ? "true" : undefined}
      disabled={disabled}
      title={title}
      onClick={handleClick}
      className={`w-full flex items-center justify-between ${sizingClass} text-left transition-colors select-none border-l-2 ${
        disabled
          ? "opacity-40 cursor-not-allowed text-[var(--text-muted)] border-transparent"
          : danger
            ? "text-[var(--status-danger-text)] hover:bg-[var(--status-danger-bg)] cursor-pointer border-transparent"
            : selected
              ? "bg-[var(--accent)]/12 text-[var(--accent)] font-semibold border-[var(--accent)] cursor-pointer"
              : "text-[var(--text-main)] hover:bg-[var(--bg-tab-hover)] hover:text-[var(--text-highlight)] cursor-pointer border-transparent"
      } ${className}`}
    >
      <div className="flex items-center gap-2.5 min-w-0 pr-2 truncate">
        {checked !== undefined ? (
          <span className="w-4 h-4 flex items-center justify-center font-bold text-[var(--accent)] shrink-0">
            {checked ? "✓" : ""}
          </span>
        ) : icon ? (
          <span className="w-4 h-4 flex items-center justify-center shrink-0">
            {icon}
          </span>
        ) : alignGutter ? (
          <span className="w-4 h-4 shrink-0" />
        ) : null}
        <span className="truncate">{label}</span>
      </div>

      <div className="shrink-0 text-[0.625rem] text-[var(--text-muted)] font-mono">
        {commandId
          ? !hideKeybinding && <KeybindingHint commandId={commandId} />
          : shortcut && <span>{shortcut}</span>}
      </div>
    </button>
  );
};

export const DropdownMenuSub: React.FC<DropdownMenuSubProps> = ({
  label,
  icon,
  alignGutter = false,
  disabled = false,
  children,
  className = "",
}) => {
  const parentCtx = useDropdown();
  const subScope = useDropdownSubScope();
  const subId = useId();
  const { isMobile, isTouchInput = false, mobilePresentation } = parentCtx;
  const useAccordion = isMobile || isTouchInput;

  const [localOpen, setLocalOpen] = useState(false);
  const [flipLeft, setFlipLeft] = useState(false);
  const [flipTop, setFlipTop] = useState(false);
  const itemRef = useRef<HTMLDivElement>(null);
  const subMenuRef = useRef<HTMLDivElement>(null);
  const accordionRef = useRef<HTMLDivElement>(null);
  const closeTimerRef = useRef<number | null>(null);
  const scrollTimerRef = useRef<number | null>(null);

  const isAccordionOpen = subScope ? subScope.openSubId === subId : localOpen;
  const isOpen = useAccordion ? isAccordionOpen : localOpen;

  const [shouldRenderAccordion, setShouldRenderAccordion] =
    useState(isAccordionOpen);
  const [isAccordionExpanded, setIsAccordionExpanded] =
    useState(isAccordionOpen);

  if (useAccordion && isAccordionOpen && !shouldRenderAccordion) {
    setShouldRenderAccordion(true);
  }
  if (useAccordion && !isAccordionOpen && isAccordionExpanded) {
    setIsAccordionExpanded(false);
  }

  const clearCloseTimer = useCallback(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const clearScrollTimer = useCallback(() => {
    if (scrollTimerRef.current !== null) {
      window.clearTimeout(scrollTimerRef.current);
      scrollTimerRef.current = null;
    }
  }, []);

  const handleMouseEnter = useCallback(() => {
    if (disabled || useAccordion) return;
    clearCloseTimer();
    setLocalOpen(true);
  }, [disabled, useAccordion, clearCloseTimer]);

  const handleMouseLeave = useCallback(() => {
    if (useAccordion) return;
    clearCloseTimer();
    closeTimerRef.current = window.setTimeout(() => {
      setLocalOpen(false);
    }, 120);
  }, [useAccordion, clearCloseTimer]);

  useEffect(() => {
    return () => {
      clearCloseTimer();
      clearScrollTimer();
    };
  }, [clearCloseTimer, clearScrollTimer]);

  useEffect(() => {
    if (!useAccordion) return;
    if (isAccordionOpen) {
      const rafId = window.requestAnimationFrame(() => {
        setIsAccordionExpanded(true);
      });
      return () => window.cancelAnimationFrame(rafId);
    }
    if (!shouldRenderAccordion) return;
    const timerId = window.setTimeout(() => {
      setShouldRenderAccordion(false);
    }, 170);
    return () => window.clearTimeout(timerId);
  }, [useAccordion, isAccordionOpen, shouldRenderAccordion]);

  // Auto-flip before paint based on parent item space so the desktop flyout never clips or oscillates.
  useLayoutEffect(() => {
    if (!isOpen || useAccordion || !itemRef.current || !subMenuRef.current) return;

    const itemRect = itemRef.current.getBoundingClientRect();
    const subWidth = subMenuRef.current.offsetWidth || 180;
    const subHeight = subMenuRef.current.offsetHeight || 160;
    const margin = 10;

    const spaceRight = window.innerWidth - itemRect.right - margin;
    const spaceLeft = itemRect.left - margin;
    setFlipLeft(spaceRight < subWidth && spaceLeft >= spaceRight);

    const spaceBelow = window.innerHeight - itemRect.top - margin;
    const spaceAbove = itemRect.bottom - margin;
    setFlipTop(spaceBelow < subHeight && spaceAbove > spaceBelow);
  }, [isOpen, useAccordion]);

  const sizingClass = getItemSizingClass(
    isMobile,
    isTouchInput,
    mobilePresentation,
  );

  if (useAccordion) {
    const handleToggleAccordion = (e: React.MouseEvent) => {
      e.stopPropagation();
      if (disabled) return;
      const next = !isAccordionOpen;
      clearScrollTimer();
      if (subScope) {
        subScope.setOpenSubId(next ? subId : null);
      } else {
        setLocalOpen(next);
      }
      if (next) {
        scrollTimerRef.current = window.setTimeout(() => {
          scrollTimerRef.current = null;
          const el = accordionRef.current;
          if (el && typeof el.scrollIntoView === "function") {
            el.scrollIntoView({
              block: "nearest",
              behavior: "smooth",
            });
          }
        }, 200);
      }
    };

    return (
      <DropdownContext.Provider value={{ ...parentCtx, alignGutter }}>
        <div ref={accordionRef} className={`my-0.5 ${className}`}>
          <button
            type="button"
            role="menuitem"
            aria-haspopup="true"
            aria-expanded={isAccordionOpen}
            disabled={disabled}
            onClick={handleToggleAccordion}
            className={`w-full flex items-center justify-between ${sizingClass} text-left transition-colors select-none border-l-2 border-transparent ${
              disabled
                ? "opacity-40 cursor-not-allowed text-[var(--text-muted)]"
                : isAccordionOpen
                  ? "text-[var(--text-highlight)] bg-[var(--bg-tab-hover)]/60"
                  : "text-[var(--text-main)] hover:bg-[var(--bg-tab-hover)]"
            }`}
          >
            <div className="flex items-center gap-2.5 truncate">
              {icon ? (
                <span className="w-4 h-4 flex items-center justify-center shrink-0">
                  {icon}
                </span>
              ) : parentCtx.alignGutter ? (
                <span className="w-4 h-4 shrink-0" />
              ) : null}
              <span className="truncate font-medium">{label}</span>
            </div>
            <ChevronRight
              className={`w-3.5 h-3.5 transition-transform duration-150 text-[var(--text-muted)] shrink-0 ${
                isAccordionOpen ? "rotate-90 text-[var(--accent)]" : ""
              }`}
            />
          </button>
          {shouldRenderAccordion && (
            <div
              className={`accordion-panel ${
                isAccordionOpen ? "" : "pointer-events-none"
              }`}
              data-open={isAccordionExpanded}
              aria-hidden={!isAccordionOpen}
              inert={!isAccordionOpen ? true : undefined}
            >
              <div className="accordion-panel-inner">
                <DropdownSubScopeProvider>
                  <div className="pl-4 pr-1 py-1 bg-[var(--bg-app)]/50 my-0.5">
                    {children}
                  </div>
                </DropdownSubScopeProvider>
              </div>
            </div>
          )}
        </div>
      </DropdownContext.Provider>
    );
  }

  // Desktop Hover / Floating Flyout Mode
  return (
    <div
      ref={itemRef}
      className={`relative group/sub ${className}`}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <div
        role="menuitem"
        aria-haspopup="true"
        aria-expanded={isOpen}
        className={`flex items-center justify-between ${sizingClass} cursor-pointer select-none transition-colors ${
          disabled
            ? "opacity-40 cursor-not-allowed text-[var(--text-muted)]"
            : "text-[var(--text-main)] hover:bg-[var(--bg-tab-hover)] hover:text-[var(--text-highlight)]"
        }`}
      >
        <div className="flex items-center gap-2 truncate pr-2">
          {icon ? (
            <span className="w-4 h-4 flex items-center justify-center shrink-0">
              {icon}
            </span>
          ) : parentCtx.alignGutter ? (
            <span className="w-4 h-4 shrink-0" />
          ) : null}
          <span className="truncate">{label}</span>
        </div>
        <ChevronRight className="w-3 h-3 text-[var(--text-muted)] group-hover/sub:text-[var(--text-main)] shrink-0" />
      </div>

      {isOpen && (
        <DropdownContext.Provider value={{ ...parentCtx, alignGutter }}>
          {/* Transparent padding wrapper bridges the gap between parent and flyout so hover is never lost */}
          <div
            ref={subMenuRef}
            className={`absolute z-50 ${
              flipTop ? "bottom-0" : "top-0"
            } ${flipLeft ? "right-full pr-1" : "left-full pl-1"}`}
          >
            <div
              role="menu"
              style={{
                borderColor: "var(--border-popover)",
                boxShadow: "var(--shadow-popover)",
              }}
              className="min-w-[180px] py-1 bg-[var(--bg-surface)] border rounded-md backdrop-blur-md animate-fade-in"
            >
              {children}
            </div>
          </div>
        </DropdownContext.Provider>
      )}
    </div>
  );
};

export const DropdownMenuLabel: React.FC<{
  children: ReactNode;
  className?: string;
}> = ({ children, className = "" }) => (
  <div
    role="presentation"
    className={`px-3 pt-1.5 pb-1 text-[0.625rem] uppercase tracking-wider font-semibold text-[var(--text-muted)] select-none ${className}`}
  >
    {children}
  </div>
);

export const DropdownMenuSeparator: React.FC<{ className?: string }> = ({
  className = "",
}) => <hr className={`border-[var(--border-color)] my-1 ${className}`} />;
