import React from "react";
import { ChevronDown } from "lucide-react";
import { DropdownMenu } from "./DropdownMenu";

export type SplitButtonVariant = "primary" | "secondary";
export type SplitButtonSize = "sm" | "md";

export interface SplitButtonProps {
  /** Primary button label. */
  label: string;
  /** Optional leading icon for the primary action. */
  icon?: React.ReactNode;
  /** Click handler for the primary action half. */
  onClick: () => void;
  /** Menu items rendered inside the trailing dropdown popover. */
  children: React.ReactNode;
  variant?: SplitButtonVariant;
  size?: SplitButtonSize;
  disabled?: boolean;
  title?: string;
  menuTitle?: string;
  menuAriaLabel?: string;
  align?: "left" | "right";
  className?: string;
}

const VARIANT_STYLES: Record<
  SplitButtonVariant,
  { container: string; action: string; chevron: string }
> = {
  primary: {
    container: "bg-[var(--accent)]",
    action:
      "bg-[var(--accent)] text-[var(--text-on-accent)] hover:brightness-110",
    chevron:
      "bg-[var(--accent)] text-[var(--text-on-accent)] border-l border-black/15 hover:brightness-110",
  },
  secondary: {
    container: "bg-[var(--bg-surface)] border border-[var(--border-color)]",
    action:
      "bg-[var(--bg-surface)] text-[var(--text-main)] hover:bg-[var(--bg-tab-hover)]",
    chevron:
      "bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-tab-hover)] border-l border-[var(--border-color)]",
  },
};

const SIZE_STYLES: Record<
  SplitButtonSize,
  { container: string; action: string; chevron: string; iconSize: string }
> = {
  sm: {
    container: "h-6.5",
    action: "px-2.5 text-[0.6875rem] gap-1",
    chevron: "px-1.5",
    iconSize: "w-3 h-3",
  },
  md: {
    container: "h-8",
    action: "px-3 text-xs gap-1.5",
    chevron: "px-2",
    iconSize: "w-3.5 h-3.5",
  },
};

/**
 * Reusable Workbench Split Button (`Primary Action | ▾`).
 * Ensures both button halves share an exact flush height, crisp hairline divider,
 * and unified `rounded-sm` geometry while reusing `DropdownMenu` portals.
 */
export const SplitButton: React.FC<SplitButtonProps> = ({
  label,
  icon,
  onClick,
  children,
  variant = "primary",
  size = "sm",
  disabled = false,
  title,
  menuTitle = "More options",
  menuAriaLabel,
  align = "right",
  className = "",
}) => {
  const variantCls = VARIANT_STYLES[variant];
  const sizeCls = SIZE_STYLES[size];

  return (
    <div
      className={`inline-flex items-stretch rounded-sm overflow-hidden shrink-0 select-none ${sizeCls.container} ${variantCls.container} ${
        disabled ? "opacity-50" : ""
      } ${className}`}
    >
      <button
        type="button"
        disabled={disabled}
        title={title}
        onClick={onClick}
        className={`inline-flex items-center justify-center h-full font-semibold transition-all cursor-pointer disabled:cursor-not-allowed whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--text-highlight)]/40 ${sizeCls.action} ${variantCls.action}`}
      >
        {icon && (
          <span className="inline-flex items-center justify-center shrink-0">
            {icon}
          </span>
        )}
        <span>{label}</span>
      </button>

      {disabled ? (
        <span
          aria-hidden="true"
          className={`inline-flex items-center justify-center h-full ${sizeCls.chevron} ${variantCls.chevron}`}
        >
          <ChevronDown className={sizeCls.iconSize} />
        </span>
      ) : (
        <DropdownMenu
          align={align}
          alignGutter={false}
          containerClassName="inline-flex items-stretch h-full"
          triggerWrapperClassName="inline-flex items-stretch h-full"
          trigger={
            <button
              type="button"
              aria-label={menuAriaLabel ?? `More options for ${label}`}
              title={menuTitle}
              className={`inline-flex items-center justify-center h-full transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--text-highlight)]/40 ${sizeCls.chevron} ${variantCls.chevron}`}
            >
              <ChevronDown className={sizeCls.iconSize} />
            </button>
          }
        >
          {children}
        </DropdownMenu>
      )}
    </div>
  );
};
