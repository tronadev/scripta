import React from "react";
import type { ScriptInputDef } from "../types/script.types";
import { useEditorStore } from "../../tabs/store";
import { SettingSelect } from "../../../shared/components/SettingSelect";
import { ToggleSwitch } from "../../../shared/components/ToggleSwitch";
import { NumberStepper } from "../../../shared/components/NumberStepper";

export interface ScriptInputFormProps {
  inputs: ScriptInputDef[];
  values: Record<string, unknown>;
  onChange: (name: string, value: unknown) => void;
  disabled?: boolean;
  compact?: boolean;
}

const INPUT_CLASS =
  "w-full px-2.5 py-1.5 text-xs rounded-sm bg-[var(--bg-editor)] border border-[var(--border-color)] text-[var(--text-main)] placeholder:text-[var(--text-subtle)] focus:outline-none focus:border-[var(--accent)] disabled:opacity-50";

/**
 * Shared dynamic parameter form used by both `ScriptRunModal` and the
 * `Test Run` inspector tab inside `ScriptEditorView`.
 */
export const ScriptInputForm: React.FC<ScriptInputFormProps> = ({
  inputs,
  values,
  onChange,
  disabled = false,
  compact = false,
}) => {
  const tabs = useEditorStore((state) => state.tabs);
  const activeTabId = useEditorStore((state) => state.activeTabId);

  if (inputs.length === 0) {
    return (
      <div className="px-3 py-2.5 rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-editor)] text-xs text-[var(--text-muted)]">
        No input parameters required. This script runs directly against its
        configured target.
      </div>
    );
  }

  return (
    <div className={`flex flex-col ${compact ? "gap-2.5" : "gap-3"}`}>
      {inputs.map((inp) => {
        const rawVal = values[inp.name];
        const labelText = inp.label || inp.name;

        if (inp.type === "boolean") {
          return (
            <div
              key={inp.name}
              className="rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-editor)] px-2.5"
            >
              <ToggleSwitch
                label={labelText}
                description={inp.description}
                checked={Boolean(rawVal)}
                onChange={(checked) => onChange(inp.name, checked)}
                disabled={disabled}
              />
            </div>
          );
        }

        if (inp.type === "int") {
          const numVal =
            typeof rawVal === "number" && !Number.isNaN(rawVal)
              ? rawVal
              : Number(inp.defaultValue ?? 0) || 0;
          return (
            <div
              key={inp.name}
              className="rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-editor)] px-2.5"
            >
              <NumberStepper
                label={labelText}
                description={inp.description}
                value={numVal}
                min={-1_000_000}
                max={1_000_000}
                step={1}
                onChange={(next) => onChange(inp.name, next)}
                disabled={disabled}
              />
            </div>
          );
        }

        if (inp.type === "tab") {
          const options = tabs.map((tab) => ({
            value: tab.id,
            label:
              tab.id === activeTabId ? `${tab.name} (active)` : tab.name,
          }));
          return (
            <div
              key={inp.name}
              className="rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-editor)] px-2.5"
            >
              <SettingSelect
                label={labelText}
                description={inp.description}
                value={String(rawVal ?? activeTabId ?? "")}
                options={
                  options.length > 0
                    ? options
                    : [{ value: "", label: "No open tabs" }]
                }
                onChange={(next) => onChange(inp.name, next)}
                disabled={disabled || options.length === 0}
                triggerClassName="max-w-[14rem]"
              />
            </div>
          );
        }

        if (inp.type === "dropdown") {
          const opts = (inp.options ?? []).map((opt) => ({
            value: opt,
            label: opt,
          }));
          return (
            <div
              key={inp.name}
              className="rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-editor)] px-2.5"
            >
              <SettingSelect
                label={labelText}
                description={inp.description}
                value={String(rawVal ?? opts[0]?.value ?? "")}
                options={
                  opts.length > 0 ? opts : [{ value: "", label: "No options" }]
                }
                onChange={(next) => onChange(inp.name, next)}
                disabled={disabled || opts.length === 0}
                triggerClassName="max-w-[14rem]"
              />
            </div>
          );
        }

        return (
          <div key={inp.name} className="flex flex-col gap-1">
            <label
              htmlFor={`script-input-${inp.name}`}
              className="text-xs font-medium text-[var(--text-main)]"
            >
              {labelText}
              {inp.required && (
                <span className="text-[var(--status-danger-text)] ml-0.5">
                  *
                </span>
              )}
            </label>

            {inp.type === "text" ? (
              <textarea
                id={`script-input-${inp.name}`}
                rows={compact ? 2 : 3}
                required={inp.required}
                disabled={disabled}
                value={String(rawVal ?? "")}
                onChange={(e) => onChange(inp.name, e.target.value)}
                className={`${INPUT_CLASS} resize-y font-mono`}
              />
            ) : (
              <input
                id={`script-input-${inp.name}`}
                type={inp.type === "datetime" ? "datetime-local" : "text"}
                required={inp.required}
                disabled={disabled}
                value={String(rawVal ?? "")}
                onChange={(e) => onChange(inp.name, e.target.value)}
                className={INPUT_CLASS}
              />
            )}

            {inp.description && (
              <span className="text-[0.6875rem] text-[var(--text-muted)]">
                {inp.description}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
};
