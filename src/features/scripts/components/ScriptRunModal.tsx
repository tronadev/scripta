import React, { useState } from "react";
import { Play, Square, Terminal } from "lucide-react";
import type { ScriptRunResult, UserScript } from "../types/script.types";
import { useEditorStore } from "../../tabs/store";
import {
  getRememberedScriptInputs,
  useScriptRunner,
} from "../hooks/useScriptRunner";
import { buildDefaultInputValues } from "../services/scriptSchema";
import { Z_INDEX } from "../../../core/constants/zIndex";
import { ModalWrapper } from "../../../shared/components/ModalWrapper";
import { InlineBanner } from "../../../shared/components/InlineBanner";
import { ScriptInputForm } from "./ScriptInputForm";

export interface ScriptRunModalProps {
  script: UserScript;
  isOpen: boolean;
  initialResult?: ScriptRunResult | null;
  onClose: () => void;
}

export const ScriptRunModal: React.FC<ScriptRunModalProps> = ({
  script,
  isOpen,
  initialResult = null,
  onClose,
}) => {
  const tabs = useEditorStore((state) => state.tabs);
  const activeTabId = useEditorStore((state) => state.activeTabId);

  const [formValues, setFormValues] = useState<Record<string, unknown>>(() => {
    const defaults = buildDefaultInputValues(
      script.inputs,
      activeTabId,
      tabs[0]?.id ?? null,
    );
    const remembered = getRememberedScriptInputs(script.id);
    if (!remembered) return defaults;
    // Keep only keys that still exist and ensure tab IDs are still valid
    const merged: Record<string, unknown> = { ...defaults };
    for (const inp of script.inputs) {
      if (!(inp.name in remembered)) continue;
      if (inp.type === "tab") {
        const exists = tabs.some((t) => t.id === remembered[inp.name]);
        if (exists) merged[inp.name] = remembered[inp.name];
      } else {
        merged[inp.name] = remembered[inp.name];
      }
    }
    return merged;
  });

  const { runScript, abortRun, isRunning, lastResult } = useScriptRunner();
  const displayResult = lastResult ?? initialResult;

  if (!isOpen) return null;

  const handleInputChange = (name: string, value: unknown) => {
    setFormValues((prev) => ({ ...prev, [name]: value }));
  };

  const handleExecute = async (e: React.FormEvent) => {
    e.preventDefault();
    await runScript(script, formValues);
  };

  return (
    <ModalWrapper
      isOpen={isOpen}
      onClose={() => {
        if (isRunning) {
          abortRun();
        }
        onClose();
      }}
      maxWidthClass="max-w-xl"
      containerHeightClass="h-auto max-h-[85vh]"
      zIndex={Z_INDEX.MODAL_SECONDARY}
      icon={<Terminal className="w-4 h-4" />}
      title={script.name}
      subtitle={script.description || "Run script against your active document"}
      footer={
        <div className="flex items-center justify-end gap-2">
          {isRunning ? (
            <button
              type="button"
              onClick={abortRun}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-sm border cursor-pointer"
              style={{
                backgroundColor: "var(--status-danger-bg)",
                borderColor: "var(--status-danger-border)",
                color: "var(--status-danger-text)",
              }}
            >
              <Square className="w-3 h-3 fill-current" />
              <span>Stop</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 text-xs rounded-sm bg-[var(--bg-surface)] hover:bg-[var(--bg-tab-hover)] border border-[var(--border-color)] text-[var(--text-main)] transition-colors cursor-pointer"
            >
              Close
            </button>
          )}
          <button
            type="submit"
            form="script-run-form"
            disabled={isRunning}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold rounded-sm bg-[var(--accent)] text-[var(--text-on-accent)] hover:brightness-110 disabled:opacity-60 disabled:cursor-not-allowed transition-all cursor-pointer"
          >
            <Play className="w-3 h-3 fill-current" />
            <span>{isRunning ? "Running..." : "Execute Script"}</span>
          </button>
        </div>
      }
    >
      <form
        id="script-run-form"
        onSubmit={handleExecute}
        className="p-4 flex flex-col gap-3.5 text-[var(--text-main)]"
      >
        <ScriptInputForm
          inputs={script.inputs}
          values={formValues}
          onChange={handleInputChange}
          disabled={isRunning}
        />

        {displayResult && (
          <div className="flex flex-col gap-2 pt-1">
            <InlineBanner
              compact
              variant={
                displayResult.aborted
                  ? "warning"
                  : displayResult.success
                    ? "success"
                    : "error"
              }
              message={
                displayResult.aborted
                  ? "Execution cancelled by user."
                  : displayResult.success
                    ? `Completed in ${displayResult.durationMs}ms${
                        displayResult.mutationMode === "replace-selection"
                          ? " — Replaced selection (Ctrl+Z to undo)."
                          : displayResult.mutationMode === "replace-tab"
                            ? " — Updated active tab (Ctrl+Z to undo)."
                            : displayResult.mutationMode === "new-tab"
                              ? ` — Created tab "${displayResult.outputTabName || "Script Output"}".`
                              : ""
                      }`
                    : `${displayResult.error || "Execution failed"} (${displayResult.durationMs}ms)`
              }
            />

            {displayResult.logs.length > 0 && (
              <div className="rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-editor)] p-2.5 max-h-40 overflow-y-auto font-mono text-[0.6875rem] leading-relaxed text-[var(--text-muted)] select-text">
                {displayResult.logs.map((line, idx) => (
                  <div key={idx} className="whitespace-pre-wrap break-words">
                    {line}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </form>
    </ModalWrapper>
  );
};
