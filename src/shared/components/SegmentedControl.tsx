import React, { useRef } from "react";

export interface SegmentedControlOption<T extends string | number = string> {
  value: T;
  label: string;
  title?: string;
  icon?: React.ReactNode;
  badge?: React.ReactNode;
  disabled?: boolean;
}

export interface SegmentedControlProps<T extends string | number = string> {
  options: readonly SegmentedControlOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel?: string;
  /** Renders compact icon-only buttons with tooltips and aria-labels. */
  iconOnly?: boolean;
  /** Stretches buttons evenly to fill the container width. */
  fullWidth?: boolean;
  size?: "sm" | "md";
  className?: string;
}

/**
 * Reusable segmented radio group built on semantic theme tokens.
 * Uses crisp Workbench radii (`rounded-lg` track / `rounded-md` thumb),
 * scales proportionally with root `rem` UI Scale, and supports arrow-key navigation.
 */
export function SegmentedControl<T extends string | number = string>({
  options,
  value,
  onChange,
  ariaLabel,
  iconOnly = false,
  fullWidth = false,
  size = "md",
  className = "",
}: SegmentedControlProps<T>) {
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    const enabledIndices = options
      .map((opt, idx) => (opt.disabled ? -1 : idx))
      .filter((idx) => idx !== -1);

    if (enabledIndices.length === 0) return;

    const currentPos = enabledIndices.indexOf(index);
    let nextIndex: number | null = null;

    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      nextIndex = enabledIndices[(currentPos + 1) % enabledIndices.length];
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      nextIndex =
        enabledIndices[
          (currentPos - 1 + enabledIndices.length) % enabledIndices.length
        ];
    } else if (event.key === "Home") {
      nextIndex = enabledIndices[0];
    } else if (event.key === "End") {
      nextIndex = enabledIndices[enabledIndices.length - 1];
    }

    if (nextIndex === null) return;

    event.preventDefault();
    const targetOption = options[nextIndex];
    onChange(targetOption.value);
    buttonRefs.current[nextIndex]?.focus();
  };

  const buttonSizeClass = iconOnly
    ? size === "sm"
      ? "h-6 w-7.5"
      : "h-7 w-9"
    : size === "sm"
      ? "h-6 px-2.5 text-[0.6875rem] gap-1"
      : "h-7 px-3 text-xs gap-1.5";

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={`${fullWidth ? "flex w-full" : "inline-flex"} items-center gap-0.5 rounded-lg p-0.5 bg-[var(--bg-segmented-track)] border border-[var(--border-color)] shrink-0 ${className}`}
    >
      {options.map((opt, index) => {
        const isSelected = opt.value === value;
        return (
          <button
            key={String(opt.value)}
            ref={(el) => {
              buttonRefs.current[index] = el;
            }}
            type="button"
            role="radio"
            aria-checked={isSelected}
            aria-label={opt.label}
            title={opt.title ?? (iconOnly ? opt.label : undefined)}
            tabIndex={isSelected ? 0 : -1}
            disabled={opt.disabled}
            onClick={() => !opt.disabled && onChange(opt.value)}
            onKeyDown={(e) => handleKeyDown(e, index)}
            className={`${fullWidth ? "flex-1 " : ""}inline-flex items-center justify-center rounded-md border transition-all duration-150 ease-out cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/60 disabled:opacity-50 disabled:cursor-not-allowed ${buttonSizeClass} ${
              isSelected
                ? "bg-[var(--bg-segmented-thumb)] border-[var(--border-segmented-thumb)] text-[var(--text-highlight)] font-medium shadow-xs"
                : "bg-transparent border-transparent text-[var(--text-muted)] hover:text-[var(--text-main)]"
            }`}
          >
            {opt.icon && (
              <span className="inline-flex items-center justify-center shrink-0">
                {opt.icon}
              </span>
            )}
            {!iconOnly && <span className="whitespace-nowrap">{opt.label}</span>}
            {!iconOnly && opt.badge !== undefined && (
              <span className="inline-flex items-center justify-center shrink-0">
                {opt.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
