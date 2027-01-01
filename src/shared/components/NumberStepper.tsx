import React, { useCallback, useEffect, useRef } from "react";
import { Minus, Plus } from "lucide-react";

const HOLD_INITIAL_DELAY_MS = 400;
const HOLD_REPEAT_INTERVAL_MS = 75;

export interface NumberStepperProps {
  label: string;
  description?: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (value: number) => void;
  disabled?: boolean;
}

/**
 * Reusable trailing numeric stepper row (`−  14px  +`) matching the Workbench
 * aesthetic (`rounded-sm`) and vertical rhythm of `SettingSelect` and `ToggleSwitch`.
 * Supports press-and-hold auto-repeat for continuous adjustment.
 */
export const NumberStepper: React.FC<NumberStepperProps> = ({
  label,
  description,
  value,
  min,
  max,
  step = 1,
  unit = "",
  onChange,
  disabled = false,
}) => {
  const canDecrement = !disabled && value - step >= min;
  const canIncrement = !disabled && value + step <= max;

  const valueRef = useRef(value);
  const onChangeRef = useRef(onChange);
  const delayTimerRef = useRef<number | null>(null);
  const repeatTimerRef = useRef<number | null>(null);
  const didRepeatRef = useRef(false);
  const cleanupListenersRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    valueRef.current = value;
  }, [value]);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const stopHold = useCallback(() => {
    if (delayTimerRef.current !== null) {
      window.clearTimeout(delayTimerRef.current);
      delayTimerRef.current = null;
    }
    if (repeatTimerRef.current !== null) {
      window.clearInterval(repeatTimerRef.current);
      repeatTimerRef.current = null;
    }
    if (cleanupListenersRef.current) {
      cleanupListenersRef.current();
      cleanupListenersRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (disabled) {
      stopHold();
    }
  }, [disabled, stopHold]);

  useEffect(() => stopHold, [stopHold]);

  const applyStep = useCallback(
    (direction: -1 | 1, advanceRef = false) => {
      if (disabled) {
        stopHold();
        return;
      }
      const next = Math.min(
        max,
        Math.max(min, valueRef.current + direction * step),
      );
      if (next === valueRef.current) {
        stopHold();
        return;
      }
      if (advanceRef) {
        valueRef.current = next;
      }
      onChangeRef.current(next);
      if (advanceRef) {
        if (next - step < min && direction === -1) {
          stopHold();
        } else if (next + step > max && direction === 1) {
          stopHold();
        }
      }
    },
    [disabled, max, min, step, stopHold],
  );

  const startHold = useCallback(
    (direction: -1 | 1) => (e: React.PointerEvent<HTMLButtonElement>) => {
      if (disabled) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;
      if (direction === -1 && valueRef.current - step < min) return;
      if (direction === 1 && valueRef.current + step > max) return;

      stopHold();
      didRepeatRef.current = false;
      const onEnd = () => stopHold();
      window.addEventListener("pointerup", onEnd);
      window.addEventListener("pointercancel", onEnd);
      window.addEventListener("blur", onEnd);
      cleanupListenersRef.current = () => {
        window.removeEventListener("pointerup", onEnd);
        window.removeEventListener("pointercancel", onEnd);
        window.removeEventListener("blur", onEnd);
      };

      delayTimerRef.current = window.setTimeout(() => {
        delayTimerRef.current = null;
        didRepeatRef.current = true;
        applyStep(direction, true);
        repeatTimerRef.current = window.setInterval(() => {
          applyStep(direction, true);
        }, HOLD_REPEAT_INTERVAL_MS);
      }, HOLD_INITIAL_DELAY_MS);
    },
    [applyStep, disabled, max, min, step, stopHold],
  );

  const handleClick = useCallback(
    (direction: -1 | 1) => () => {
      if (didRepeatRef.current) {
        didRepeatRef.current = false;
        return;
      }
      applyStep(direction);
    },
    [applyStep],
  );

  return (
    <div
      className={`flex items-center justify-between gap-4 py-2.5 px-1 select-none group transition-opacity ${
        disabled ? "opacity-50" : ""
      }`}
    >
      <div className="flex flex-col min-w-0">
        <span className="text-xs font-medium text-[var(--text-main)] group-hover:text-[var(--text-highlight)] transition-colors">
          {label}
        </span>
        {description && (
          <span className="text-[0.6875rem] text-[var(--text-muted)] leading-normal mt-0.5">
            {description}
          </span>
        )}
      </div>

      <div
        role="group"
        aria-label={label}
        className="inline-flex items-center rounded-sm bg-[var(--bg-surface)] border border-[var(--border-color)] overflow-hidden shrink-0"
      >
        <button
          type="button"
          aria-label={`Decrease ${label}`}
          disabled={!canDecrement}
          onClick={handleClick(-1)}
          onPointerDown={startHold(-1)}
          onPointerLeave={stopHold}
          onContextMenu={(e) => e.preventDefault()}
          className="h-7 w-7 inline-flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-highlight)] hover:bg-[var(--bg-tab-hover)] transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-[var(--text-muted)] touch-none"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>

        <span
          aria-live="polite"
          className="min-w-[3.25rem] px-1.5 text-center font-mono text-xs font-medium text-[var(--text-main)] tabular-nums border-x border-[var(--border-color)] leading-7"
        >
          {value}
          {unit}
        </span>

        <button
          type="button"
          aria-label={`Increase ${label}`}
          disabled={!canIncrement}
          onClick={handleClick(1)}
          onPointerDown={startHold(1)}
          onPointerLeave={stopHold}
          onContextMenu={(e) => e.preventDefault()}
          className="h-7 w-7 inline-flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-highlight)] hover:bg-[var(--bg-tab-hover)] transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-[var(--text-muted)] touch-none"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
