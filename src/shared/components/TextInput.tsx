import React, { useId } from "react";

export type TextInputSize = "sm" | "md";

export interface TextInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "size"> {
  /** Optional visible label rendered above the input field. */
  label?: React.ReactNode;
  /** Optional helper text rendered below the input field (hidden when `error` is shown). */
  description?: React.ReactNode;
  /** Optional validation error message; highlights border with danger status token. */
  error?: React.ReactNode;
  /** Optional icon rendered inside the left edge of the input. */
  leadingIcon?: React.ReactNode;
  /** Optional element (button, badge, etc.) rendered inside the right edge of the input. */
  trailing?: React.ReactNode;
  /** Use monospace font family (ideal for variable names, paths, regex, tokens). */
  monospace?: boolean;
  /** Visual density preset matching Scripta workbench surfaces. */
  size?: TextInputSize;
  /** Extra CSS classes for the outer wrapper container. */
  containerClassName?: string;
}

const SIZE_CLASSES: Record<TextInputSize, { input: string; label: string }> = {
  sm: {
    input: "px-2 py-1 text-[0.6875rem] rounded-sm",
    label: "text-[0.625rem]",
  },
  md: {
    input: "px-2.5 py-1.5 text-xs rounded-sm",
    label: "text-[0.6875rem]",
  },
};

/**
 * Shared styled text input primitive following Scripta Workbench Design Language.
 * Uses semantic CSS tokens (`--bg-surface`, `--border-color`, `--accent`, `--status-danger-*`).
 */
export const TextInput = React.forwardRef<HTMLInputElement, TextInputProps>(
  (
    {
      id,
      label,
      description,
      error,
      leadingIcon,
      trailing,
      monospace = false,
      size = "md",
      containerClassName = "",
      className = "",
      type = "text",
      disabled = false,
      ...rest
    },
    ref,
  ) => {
    const generatedId = useId();
    const inputId = id ?? generatedId;
    const sizeStyle = SIZE_CLASSES[size];

    const borderClass = error
      ? "border-[var(--status-danger-border)] focus:border-[var(--status-danger-text)]"
      : "border-[var(--border-color)] focus:border-[var(--accent)]";

    return (
      <div className={`flex flex-col gap-0.5 min-w-0 ${containerClassName}`}>
        {label && (
          <label
            htmlFor={inputId}
            className={`${sizeStyle.label} font-medium text-[var(--text-muted)] select-none truncate`}
          >
            {label}
          </label>
        )}

        <div className="relative flex items-center min-w-0">
          {leadingIcon && (
            <span className="pointer-events-none absolute left-2 flex items-center justify-center text-[var(--text-muted)]">
              {leadingIcon}
            </span>
          )}

          <input
            ref={ref}
            id={inputId}
            type={type}
            disabled={disabled}
            aria-invalid={error ? true : undefined}
            className={`w-full min-w-0 bg-[var(--bg-surface)] border text-[var(--text-main)] placeholder:text-[var(--text-subtle)] focus:outline-none transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${borderClass} ${sizeStyle.input} ${
              monospace ? "font-mono" : ""
            } ${leadingIcon ? "pl-7" : ""} ${trailing ? "pr-7" : ""} ${className}`}
            {...rest}
          />

          {trailing && (
            <span className="absolute right-1.5 flex items-center justify-center">
              {trailing}
            </span>
          )}
        </div>

        {error ? (
          <span className="text-[0.625rem] text-[var(--status-danger-text)] leading-snug">
            {error}
          </span>
        ) : description ? (
          <span className="text-[0.625rem] text-[var(--text-muted)] leading-snug">
            {description}
          </span>
        ) : null}
      </div>
    );
  },
);

TextInput.displayName = "TextInput";
export default TextInput;
