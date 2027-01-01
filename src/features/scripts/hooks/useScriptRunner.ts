import { useState, useCallback, useRef } from "react";
import { useEditorStore } from "../../tabs/store";
import { useEditorView } from "../../editor/context/useEditorView";
import { defaultScriptEngine } from "../engine/workerScriptEngine";
import type {
  IScriptExecutionEngine,
  ScriptExecutionHandle,
} from "../engine/types";
import type {
  ScriptExecutionContextTab,
  ScriptRunResult,
  UserScript,
} from "../types/script.types";
import type { SupportedLanguage } from "../../../core/types/file.types";

const sessionInputMemory = new Map<string, Record<string, unknown>>();

export function getRememberedScriptInputs(
  scriptId: string,
): Record<string, unknown> | undefined {
  return sessionInputMemory.get(scriptId);
}

export function rememberScriptInputs(
  scriptId: string,
  values: Record<string, unknown>,
): void {
  sessionInputMemory.set(scriptId, values);
}

function shouldIncludeAllTabContents(script: Pick<UserScript, "code" | "inputs">): boolean {
  if (script.inputs.some((inp) => inp.type === "tab")) return true;
  return /\bcontext\s*\.\s*(?:getTab|getAllTabs)\b/.test(script.code);
}

export interface RunScriptOptions {
  /** If true, runs script and returns output without mutating tabs/editor (used in Editor Test Run). */
  dryRun?: boolean;
  /** Optional override for target text during dry-run testing without touching open tabs. */
  mockTargetText?: string;
  engine?: IScriptExecutionEngine;
}

export function useScriptRunner() {
  const [isRunning, setIsRunning] = useState(false);
  const [lastResult, setLastResult] = useState<ScriptRunResult | null>(null);
  const activeHandleRef = useRef<ScriptExecutionHandle | null>(null);

  const tabs = useEditorStore((state) => state.tabs);
  const activeTabId = useEditorStore((state) => state.activeTabId);
  const createTab = useEditorStore((state) => state.createTab);
  const updateTabContent = useEditorStore((state) => state.updateTabContent);
  const { getActiveBridge } = useEditorView();

  const abortRun = useCallback(() => {
    activeHandleRef.current?.abort();
    activeHandleRef.current = null;
    setIsRunning(false);
  }, []);

  const clearResult = useCallback(() => {
    setLastResult(null);
  }, []);

  const runScript = useCallback(
    async (
      script: Pick<UserScript, "id" | "name" | "code" | "target" | "permissions" | "inputs">,
      inputs: Record<string, unknown>,
      options: RunScriptOptions = {},
    ): Promise<ScriptRunResult> => {
      activeHandleRef.current?.abort();
      setIsRunning(true);
      setLastResult(null);

      if (!options.dryRun && script.id) {
        rememberScriptInputs(script.id, inputs);
      }

      const bridge = getActiveBridge();
      const selectedText = bridge?.getSelection() ?? "";
      const includeAllContents = shouldIncludeAllTabContents(script);

      const contextTabs: ScriptExecutionContextTab[] = tabs.map((t) => {
        const isActive = t.id === activeTabId;
        return {
          id: t.id,
          name: t.name,
          language: t.language,
          ...(isActive || includeAllContents ? { content: t.content } : {}),
          ...(isActive ? { selectedText } : {}),
        };
      });

      const hasMockTarget = options.mockTargetText !== undefined;
      const mockText = options.mockTargetText ?? "";

      let activeTab =
        contextTabs.find((t) => t.id === activeTabId) ?? null;

      if (hasMockTarget) {
        if (activeTab) {
          activeTab = {
            ...activeTab,
            content:
              script.target === "selection"
                ? activeTab.content || mockText
                : mockText,
            selectedText:
              script.target === "selection" ? mockText : activeTab.selectedText,
          };
        } else {
          activeTab = {
            id: "__mock_test_tab__",
            name: "Sample Text",
            language: "plaintext",
            content: mockText,
            selectedText: script.target === "selection" ? mockText : "",
          };
        }
      }

      const engine = options.engine ?? defaultScriptEngine;
      const handle = engine.execute({
        code: script.code,
        inputs,
        target: script.target,
        permissions: script.permissions,
        currentTab: activeTab,
        openTabs: contextTabs,
      });

      activeHandleRef.current = handle;
      const result = await handle.promise;
      if (activeHandleRef.current === handle) {
        activeHandleRef.current = null;
      }

      setIsRunning(false);
      setLastResult(result);

      if (result.success && !options.dryRun) {
        const output = result.outputContent ?? "";
        const mode = result.mutationMode ?? "none";

        if (mode === "replace-selection") {
          const replaced = bridge?.replaceSelection(output) ?? false;
          if (!replaced && output) {
            createTab(
              result.outputTabName || `${script.name} Output`,
              output,
              result.outputLanguage as SupportedLanguage | undefined,
            );
          }
        } else if (mode === "replace-tab" && activeTabId) {
          if (bridge) {
            // Single CodeMirror transaction keeps Ctrl+Z undo intact
            bridge.replaceContent(output);
          }
          updateTabContent(activeTabId, output);
        } else if (mode === "append-tab" && activeTabId) {
          if (bridge) {
            bridge.insertText(output);
          } else {
            const currentContent =
              tabs.find((t) => t.id === activeTabId)?.content ?? "";
            updateTabContent(activeTabId, currentContent + output);
          }
        } else if (mode === "new-tab" && output !== "") {
          createTab(
            result.outputTabName || `${script.name} Output`,
            output,
            result.outputLanguage as SupportedLanguage | undefined,
          );
        }
      }

      return result;
    },
    [tabs, activeTabId, createTab, updateTabContent, getActiveBridge],
  );

  return {
    runScript,
    abortRun,
    clearResult,
    isRunning,
    lastResult,
  };
}
