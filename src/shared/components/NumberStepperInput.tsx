import React, { useCallback } from "react";
import { ChevronUp, ChevronDown } from "lucide-react";

export interface NumberStepperInputProps {
  id?: string;
  inputRef?: React.RefObject<HTMLInputElement | null>;
  value: string;
  onChange: (nextValue: string) => void;
  min?: number;
  max?: number;
  step?: number;
  shiftStepMultiplier?: number;
  placeholder?: string;
  disabled?: boolean;
  hasError?: boolean;
  ariaDescribedBy?: string;
  className?: string;
  /** Optional custom step handler (e.g., preserving `:col` in `line:col`). */
  onStep?: (delta: number) => void;
  /** Optional override for increment button disabled state. */
  canIncrement?: boolean;
  /** Optional override for decrement button disabled state. */
  canDecrement?: boolean;
}

function clamp(num: number, min?: number, max?: number): number {
  let result = num;
  if (min !== undefined) result = Math.max(min, result);
  if (max !== undefined) result = Math.min(max, result);
  return result;
}

/**
 * Theme-consistent numeric input with integrated stepper buttons.
 * Uses `type="text" inputMode="numeric"` so native OS spinners never render
 * inconsistently across browsers and extended formats like `line:col` work.
 */
export const NumberStepperInput: React.FC<NumberStepperInputProps> = ({
  id,
  inputRef,
  value,
  onChange,
  min,
  max,
  step = 1,
  shiftStepMultiplier = 10,
  placeholder,
  disabled = false,
  hasError = false,
  ariaDescribedBy,
  className = "",
  onStep,
  canIncrement,
  canDecrement,
}) => {
  const parsedValue = /^-?\d+$/.test(value.trim())
    ? Number.parseInt(value.trim(), 10)
    : null;

  const isIncDisabled =
    disabled ||
    (canIncrement !== undefined
      ? !canIncrement
      : max !== undefined && parsedValue !== null && parsedValue >= max);

  const isDecDisabled =
    disabled ||
    (canDecrement !== undefined
      ? !canDecrement
      : min !== undefined && parsedValue !== null && parsedValue <= min);

  const applyStep = useCallback(
    (delta: number) => {
      if (disabled) return;
      if (onStep) {
        onStep(delta);
        return;
      }
      const base = parsedValue ?? min ?? 0;
      const next = clamp(base + delta, min, max);
      onChange(String(next));
    },
    [disabled, onStep, parsedValue, min, max, onChange],
  );

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      const direction = e.key === "ArrowUp" ? 1 : -1;
      const magnitude = e.shiftKey ? step * shiftStepMultiplier : step;
      applyStep(direction * magnitude);
    }
  };

  const keepInputFocus = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
  };

  return (
    <div
      className={`group relative flex items-stretch w-full rounded bg-[var(--bg-app)] border transition-colors overflow-hidden ${
        hasError
          ? "border-[var(--status-danger-text)] focus-within:border-[var(--status-danger-text)]"
          : "border-[var(--border-color)] focus-within:border-[var(--accent)]"
      } ${disabled ? "opacity-60 cursor-not-allowed" : ""} ${className}`}
    >
      <input
        id={id}
        ref={inputRef}
        type="text"
        inputMode="numeric"
        value={value}
        disabled={disabled}
        aria-invalid={hasError}
        aria-describedby={ariaDescribedBy}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        className="w-full min-w-0 px-2.5 py-1.5 bg-transparent font-mono tabular-nums text-[var(--text-highlight)] placeholder:text-[var(--text-subtle)] outline-none"
      />
      <div className="flex flex-col shrink-0 w-6 border-l border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <button
          type="button"
          tabIndex={-1}
          disabled={isIncDisabled}
          onMouseDown={keepInputFocus}
          onClick={() => applyStep(step)}
          aria-label="Increment value"
          title="Increment (Up arrow, Shift for larger step)"
          className="flex-1 flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-highlight)] hover:bg-[var(--bg-tab-hover)] disabled:opacity-35 disabled:hover:bg-transparent disabled:hover:text-[var(--text-muted)] disabled:cursor-not-allowed transition-colors cursor-pointer border-b border-[var(--border-subtle)]"
        >
          <ChevronUp className="w-3 h-3" />
        </button>
        <button
          type="button"
          tabIndex={-1}
          disabled={isDecDisabled}
          onMouseDown={keepInputFocus}
          onClick={() => applyStep(-step)}
          aria-label="Decrement value"
          title="Decrement (Down arrow, Shift for larger step)"
          className="flex-1 flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-highlight)] hover:bg-[var(--bg-tab-hover)] disabled:opacity-35 disabled:hover:bg-transparent disabled:hover:text-[var(--text-muted)] disabled:cursor-not-allowed transition-colors cursor-pointer"
        >
          <ChevronDown className="w-3 h-3" />
        </button>
      </div>
    </div>
  );
};
