import React from "react";
import { ChevronDown } from "lucide-react";
import { DropdownMenu } from "./DropdownMenu";

export interface SettingSelectOption<T extends string | number = string> {
  value: T;
  label: string;
  hint?: string;
  icon?: React.ReactNode;
  disabled?: boolean;
}

export interface SettingSelectProps<T extends string | number = string> {
  label: string;
  description?: string;
  icon?: React.ReactNode;
  value: T;
  options: SettingSelectOption<T>[];
  onChange: (value: T) => void;
  disabled?: boolean;
  align?: "left" | "right";
  /** Optional class override for the trailing trigger button width/layout. */
  triggerClassName?: string;
}

/**
 * Reusable settings row with a trailing dropdown popover trigger, mirroring
 * the visual rhythm of `ToggleSwitch` and reusing `DropdownMenu` portals.
 */
export function SettingSelect<T extends string | number = string>({
  label,
  description,
  icon,
  value,
  options,
  onChange,
  disabled = false,
  align = "right",
  triggerClassName = "",
}: SettingSelectProps<T>) {
  const activeOption = options.find((opt) => opt.value === value);

  const triggerButton = (
    <button
      type="button"
      disabled={disabled}
      aria-label={label}
      aria-haspopup="menu"
      className={`min-w-[6.25rem] px-2.5 py-1.5 rounded-sm bg-[var(--bg-surface)] hover:bg-[var(--bg-tab-hover)] border border-[var(--border-color)] hover:border-[var(--accent)] text-xs font-medium text-[var(--text-main)] flex items-center justify-between gap-2 transition-colors cursor-pointer shrink-0 disabled:opacity-50 disabled:cursor-not-allowed ${triggerClassName}`}
    >
      <span className="truncate flex items-center gap-1.5">
        {activeOption?.icon && (
          <span className="shrink-0">{activeOption.icon}</span>
        )}
        <span>{activeOption?.label ?? String(value)}</span>
      </span>
      <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
    </button>
  );

  return (
    <div
      className={`flex items-center justify-between gap-4 py-2.5 px-1 select-none group transition-opacity ${
        disabled ? "opacity-50" : ""
      }`}
    >
      <div className="flex flex-col min-w-0">
        <span className="text-xs font-medium text-[var(--text-main)] group-hover:text-[var(--text-highlight)] transition-colors flex items-center gap-1.5">
          {icon && <span className="shrink-0">{icon}</span>}
          <span>{label}</span>
        </span>
        {description && (
          <span className="text-[0.6875rem] text-[var(--text-muted)] leading-normal mt-0.5">
            {description}
          </span>
        )}
      </div>

      {disabled ? (
        triggerButton
      ) : (
        <DropdownMenu
          align={align}
          alignGutter={false}
          scrollable
          maxHeight={320}
          trigger={triggerButton}
        >
          {options.map((opt) => {
            const isSelected = opt.value === value;
            return (
              <DropdownMenu.Item
                key={String(opt.value)}
                label={opt.label}
                icon={opt.icon}
                shortcut={opt.hint}
                selected={isSelected}
                disabled={opt.disabled}
                onSelect={() => onChange(opt.value)}
              />
            );
          })}
        </DropdownMenu>
      )}
    </div>
  );
}
