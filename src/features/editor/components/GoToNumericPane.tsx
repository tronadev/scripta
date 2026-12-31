import React from "react";
import { NumberStepperInput } from "../../../shared/components/NumberStepperInput";

interface GoToNumericPaneProps {
  inputId: string;
  inputRef: React.RefObject<HTMLInputElement | null>;
  currentDisplay: string;
  minValue: number;
  maxValue: number;
  value: string;
  onChange: (nextValue: string) => void;
  placeholder: string;
  hasError: boolean;
  errorMessage: string;
  onStep?: (delta: number) => void;
  canIncrement?: boolean;
  canDecrement?: boolean;
}

/**
 * Shared numeric navigation form body for both Line (`line:col`) and Offset tabs.
 */
export const GoToNumericPane: React.FC<GoToNumericPaneProps> = ({
  inputId,
  inputRef,
  currentDisplay,
  minValue,
  maxValue,
  value,
  onChange,
  placeholder,
  hasError,
  errorMessage,
  onStep,
  canIncrement,
  canDecrement,
}) => {
  const errorId = `${inputId}-error`;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-col gap-2 sm:grid sm:grid-cols-[max-content_1fr] sm:items-center sm:gap-x-4 sm:gap-y-3">
        <div className="flex items-center justify-between sm:contents">
          <span className="text-[var(--text-muted)] whitespace-nowrap">
            You are here:
          </span>
          <span className="px-1 font-mono text-[var(--text-main)] font-semibold tabular-nums">
            {currentDisplay}
          </span>
        </div>

        <label
          htmlFor={inputId}
          className="text-[var(--text-highlight)] font-medium whitespace-nowrap"
        >
          You want to go to:
        </label>
        <NumberStepperInput
          id={inputId}
          inputRef={inputRef}
          value={value}
          onChange={onChange}
          min={minValue}
          max={maxValue}
          placeholder={placeholder}
          hasError={hasError}
          ariaDescribedBy={hasError ? errorId : undefined}
          onStep={onStep}
          canIncrement={canIncrement}
          canDecrement={canDecrement}
        />

        <div className="flex items-center justify-between sm:contents">
          <span className="text-[var(--text-muted)] whitespace-nowrap">
            You can&apos;t go further than:
          </span>
          <span className="px-1 font-mono text-[var(--text-muted)] tabular-nums">
            {maxValue}
          </span>
        </div>
      </div>
      <p
        id={errorId}
        role="alert"
        className="text-[0.6875rem] text-[var(--status-danger-text)] text-right min-h-[1rem]"
      >
        {hasError ? errorMessage : ""}
      </p>
    </div>
  );
};
