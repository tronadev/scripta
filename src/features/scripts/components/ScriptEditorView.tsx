import React, { useCallback, useEffect, useMemo, useState } from "react";
import { javascript } from "@codemirror/lang-javascript";
import { json } from "@codemirror/lang-json";
import {
  BookOpen,
  Braces,
  Check,
  Code2,
  Copy,
  ListPlus,
  Play,
  Plus,
  RefreshCw,
  Save,
  SlidersHorizontal,
  Sparkles,
  Square,
  Trash2,
  WrapText,
} from "lucide-react";
import { useEmbeddedCodeMirror } from "../hooks/useEmbeddedCodeMirror";
import { createScriptJsonCompletionSource } from "../services/scriptCompletionSource";
import { ScriptCompletionOrchestrator } from "../completion/completionOrchestrator";
import { createRuntimeContextProvider } from "../completion/runtimeContextProvider";
import { createLightweightInferenceProvider } from "../completion/lightweightProvider";
import { createTsWorkerIntelligenceProvider } from "../completion/tsWorkerProvider";
import type { ScriptEngineTier } from "../completion/types";
import type { ResourceProgress } from "../../../core/resources";
import { useScriptRunner } from "../hooks/useScriptRunner";
import { useSettingsStore } from "../../settings/store/settingsStore";
import { useEditorStore } from "../../tabs/store";
import { useEditorView } from "../../editor/context/useEditorView";
import type {
  ScriptFolder,
  ScriptInputDef,
  ScriptInputType,
  ScriptSampleTest,
  ScriptTarget,
  UserScript,
} from "../types/script.types";
import type { ScriptInputDraft } from "../store/createScriptStore";
import {
  buildDefaultInputValues,
  parseRawScriptJson,
  sanitizeInputs,
  toRawScriptJson,
  validateUserScript,
} from "../services/scriptSchema";
import { SegmentedControl } from "../../../shared/components/SegmentedControl";
import { SettingSelect } from "../../../shared/components/SettingSelect";
import { ToggleSwitch } from "../../../shared/components/ToggleSwitch";
import { DropdownMenu } from "../../../shared/components/DropdownMenu";
import { InlineBanner } from "../../../shared/components/InlineBanner";
import { dialog } from "../../../shared/dialog/dialogStore";
import { ScriptInputForm } from "./ScriptInputForm";
import { StdlibReferenceView } from "./StdlibReferenceView";

export interface ScriptEditorViewProps {
  script?: UserScript;
  folders: ScriptFolder[];
  onSave: (draft: ScriptInputDraft) => Promise<void>;
  onCancel: () => void;
}

type InspectorTab = "config" | "inputs" | "test" | "json";
type TestInputSource = "active" | "custom";

const INSPECTOR_TABS = [
  { value: "config", label: "Config", icon: SlidersHorizontal },
  { value: "inputs", label: "Inputs", icon: ListPlus },
  { value: "test", label: "Test Run", icon: Play },
  { value: "json", label: "JSON", icon: Braces },
] as const;

const TARGET_OPTIONS = [
  { value: "tab", label: "Tab" },
  { value: "selection", label: "Selection" },
  { value: "none", label: "None" },
] as const;

const TEST_SOURCE_OPTIONS = [
  { value: "active", label: "Active Tab" },
  { value: "custom", label: "Custom Text" },
] as const;

const INPUT_TYPE_OPTIONS: Array<{ value: ScriptInputType; label: string }> = [
  { value: "string", label: "String" },
  { value: "text", label: "Multiline" },
  { value: "int", label: "Integer" },
  { value: "boolean", label: "Boolean" },
  { value: "dropdown", label: "Dropdown" },
  { value: "tab", label: "Tab Picker" },
  { value: "datetime", label: "Date / Time" },
];

const DEFAULT_SCRIPT_CODE = `// Available in context:
// - context.target: "tab" | "selection" | "none"
// - context.targetText, context.selectedText, context.currentTab
// - context.getTab(nameOrId), context.getAllTabs()
// - context.createTab(name, content, { language? })
// - context.replaceCurrentTab(content)     (undoable Ctrl+Z)
// - context.replaceSelection(content)      (undoable Ctrl+Z)
// - context.appendToCurrentTab(content)
// - context.utils.*                        (40 built-in helpers)
// - context.log(...args)
// - context.fetch(...)                     (opt-in network permission)

async function run(inputs, context) {
  const text = context.targetText;
  context.log("Input length:", text.length);

  // Example: transform and open in a new tab
  context.createTab("Output", text);
}
`;

export const ScriptEditorView: React.FC<ScriptEditorViewProps> = ({
  script,
  folders,
  onSave,
  onCancel,
}) => {
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>("config");
  const [name, setName] = useState(script?.name ?? "");
  const [description, setDescription] = useState(script?.description ?? "");
  const [folderId, setFolderId] = useState<string | null>(
    script?.folderId ?? null,
  );
  const [target, setTarget] = useState<ScriptTarget>(script?.target ?? "tab");
  const [allowNetwork, setAllowNetwork] = useState(
    Boolean(script?.permissions?.network),
  );
  const [version, setVersion] = useState(script?.version ?? "1.0.0");
  const [author, setAuthor] = useState(script?.author ?? "");
  const [inputs, setInputs] = useState<ScriptInputDef[]>(script?.inputs ?? []);
  const [rawDropdownOptions, setRawDropdownOptions] = useState<
    Record<number, string>
  >(() => {
    const map: Record<number, string> = {};
    (script?.inputs ?? []).forEach((inp, idx) => {
      if (inp.type === "dropdown" && inp.options) {
        map[idx] = inp.options.join(", ");
      }
    });
    return map;
  });
  const [code, setCode] = useState(script?.code ?? DEFAULT_SCRIPT_CODE);
  const [sampleInput, setSampleInput] = useState(script?.sampleInput ?? "");
  const [sampleTest, setSampleTest] = useState<ScriptSampleTest | undefined>(
    script?.sampleTest,
  );
  const [isCodeWrap, setIsCodeWrap] = useState(false);
  const [isJsonWrap, setIsJsonWrap] = useState(false);
  const [isUtilOpen, setIsUtilOpen] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [isCopiedJson, setIsCopiedJson] = useState(false);
  const [isAppliedJson, setIsAppliedJson] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const tabs = useEditorStore((state) => state.tabs);
  const activeTabId = useEditorStore((state) => state.activeTabId);
  const themeMode = useSettingsStore((state) => state.settings.theme);
  const { getActiveBridge } = useEditorView();

  const [testSource, setTestSource] = useState<TestInputSource>("active");
  const [mockTargetText, setMockTargetText] = useState(
    script?.sampleTest?.input ?? "",
  );

  const [testValues, setTestValues] = useState<Record<string, unknown>>(() => {
    const defaults = buildDefaultInputValues(
      script?.inputs ?? [],
      activeTabId,
      tabs[0]?.id ?? null,
    );
    if (script?.sampleInput) {
      try {
        const parsed = JSON.parse(script.sampleInput) as unknown;
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          return { ...defaults, ...(parsed as Record<string, unknown>) };
        }
      } catch {
        // Ignore invalid legacy sampleInput string
      }
    }
    return defaults;
  });

  const { runScript, abortRun, isRunning, lastResult } = useScriptRunner();

  const [engineBundle] = useState(() => {
    let currentInputs: readonly ScriptInputDef[] = script?.inputs ?? [];
    const runtimeProvider = createRuntimeContextProvider();
    const lightweightProvider = createLightweightInferenceProvider();
    const tsProvider = createTsWorkerIntelligenceProvider(currentInputs);
    const orchestrator = new ScriptCompletionOrchestrator({
      providers: [runtimeProvider, tsProvider, lightweightProvider],
      env: { getInputs: () => currentInputs },
    });
    return {
      orchestrator,
      tsProvider,
      setInputs: (next: readonly ScriptInputDef[]) => {
        currentInputs = next;
        tsProvider.updateInputs(next);
      },
    };
  });

  const [engineTier, setEngineTier] = useState<ScriptEngineTier>(() =>
    engineBundle.tsProvider.getTier(),
  );
  const [engineProgress, setEngineProgress] = useState<ResourceProgress | null>(
    null,
  );

  useEffect(() => {
    engineBundle.setInputs(inputs);
  }, [engineBundle, inputs]);

  useEffect(() => {
    return engineBundle.tsProvider.subscribeTier(setEngineTier);
  }, [engineBundle]);

  useEffect(() => {
    return () => {
      engineBundle.orchestrator.dispose();
    };
  }, [engineBundle]);

  const handleEnableTsEngine = useCallback(async () => {
    const confirmed = await dialog.confirm({
      title: "Enable JS/TS IntelliSense Engine?",
      message:
        "Downloads the optional TypeScript Language Service (~9.8 MB) into browser cache for deep type inference and autocomplete inside Script Editor. You can clear it anytime in Preferences → Storage.",
      confirmText: "Download & Enable",
    });
    if (!confirmed) return;
    try {
      setEngineProgress({ loadedFiles: 0, totalFiles: 3 });
      await engineBundle.tsProvider.preload((p) => setEngineProgress(p));
    } catch (err) {
      await dialog.alert({
        title: "Failed to load TS Engine",
        message:
          err instanceof Error
            ? err.message
            : "Could not download TypeScript IntelliSense assets.",
        variant: "danger",
      });
    } finally {
      setEngineProgress(null);
    }
  }, [engineBundle]);

  const jsCompletionSources = useMemo(
    () => [engineBundle.orchestrator.source],
    [engineBundle],
  );

  const jsonCompletionSources = useMemo(
    () => [createScriptJsonCompletionSource()],
    [],
  );

  const {
    containerRef: codeContainerRef,
    viewRef: codeViewRef,
    setWordWrap: setCodeEditorWrap,
  } = useEmbeddedCodeMirror({
    initialDoc: script?.code ?? DEFAULT_SCRIPT_CODE,
    languageExtension: javascript(),
    themeMode,
    onDocChange: setCode,
    completionSources: jsCompletionSources,
  });

  const {
    containerRef: jsonContainerRef,
    viewRef: jsonViewRef,
    setWordWrap: setJsonEditorWrap,
  } = useEmbeddedCodeMirror({
    initialDoc: "{}",
    languageExtension: json(),
    themeMode,
    completionSources: jsonCompletionSources,
  });

  const isDirty = useMemo(() => {
    if (!script) {
      return (
        name.trim().length > 0 ||
        description.trim().length > 0 ||
        code !== DEFAULT_SCRIPT_CODE ||
        inputs.length > 0
      );
    }
    return (
      name !== script.name ||
      description !== script.description ||
      folderId !== script.folderId ||
      target !== script.target ||
      allowNetwork !== Boolean(script.permissions?.network) ||
      version !== (script.version ?? "1.0.0") ||
      author !== (script.author ?? "") ||
      code !== script.code ||
      JSON.stringify(inputs) !== JSON.stringify(script.inputs) ||
      JSON.stringify(sampleTest) !== JSON.stringify(script.sampleTest)
    );
  }, [
    script,
    name,
    description,
    folderId,
    target,
    allowNetwork,
    version,
    author,
    code,
    inputs,
    sampleTest,
  ]);

  const insertIntoCodeEditor = useCallback(
    (snippet: string) => {
      const view = codeViewRef.current;
      if (!view) return;
      const { from, to } = view.state.selection.main;
      view.dispatch({
        changes: { from, to, insert: snippet },
        selection: { anchor: from + snippet.length },
      });
      view.focus();
    },
    [codeViewRef],
  );

  const buildDraft = useCallback((): ScriptInputDraft => {
    const latestCode = codeViewRef.current
      ? codeViewRef.current.state.doc.toString()
      : code;
    const cleanedInputs = sanitizeInputs(inputs);
    return {
      id: script?.id,
      name: name.trim(),
      description: description.trim(),
      folderId,
      target,
      permissions: { network: allowNetwork },
      inputs: cleanedInputs,
      code: latestCode,
      sampleInput:
        sampleInput.trim() ||
        (cleanedInputs.length > 0 ? JSON.stringify(testValues) : undefined),
      ...(sampleTest ? { sampleTest } : {}),
      author: author.trim(),
      version: version.trim() || "1.0.0",
      pinned: script?.pinned ?? false,
    };
  }, [
    script,
    name,
    description,
    folderId,
    target,
    allowNetwork,
    inputs,
    code,
    codeViewRef,
    sampleInput,
    sampleTest,
    testValues,
    author,
    version,
  ]);

  const handleSave = useCallback(async () => {
    setValidationError(null);
    const draft = buildDraft();
    const check = validateUserScript(draft);
    if (!check.valid) {
      setValidationError(check.errors.join(" "));
      setInspectorTab("config");
      return;
    }

    setIsSaving(true);
    try {
      await onSave(draft);
    } finally {
      setIsSaving(false);
    }
  }, [buildDraft, onSave]);

  const handleCancel = useCallback(async () => {
    if (isDirty) {
      const discard = await dialog.confirm({
        title: "Discard Unsaved Changes?",
        message: "You have unsaved edits in this script. Discard them?",
        confirmText: "Discard",
        variant: "danger",
      });
      if (!discard) return;
    }
    onCancel();
  }, [isDirty, onCancel]);

  // Ctrl+S / Cmd+S shortcut to save directly inside editor
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        e.stopPropagation();
        void handleSave();
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [handleSave]);

  const syncJsonView = useCallback(() => {
    const view = jsonViewRef.current;
    if (!view) return;
    const latestCode = codeViewRef.current
      ? codeViewRef.current.state.doc.toString()
      : code;
    const jsonStr = toRawScriptJson({
      name,
      description,
      target,
      permissions: { network: allowNetwork },
      version,
      author,
      inputs,
      sampleInput,
      sampleTest,
      code: latestCode,
    });
    view.dispatch({
      changes: { from: 0, to: view.state.doc.length, insert: jsonStr },
    });
  }, [
    jsonViewRef,
    codeViewRef,
    name,
    description,
    target,
    allowNetwork,
    version,
    author,
    inputs,
    sampleInput,
    sampleTest,
    code,
  ]);

  const handleSwitchInspectorTab = (next: InspectorTab) => {
    if (next === "json") {
      syncJsonView();
      setJsonError(null);
      setIsAppliedJson(false);
    }
    setInspectorTab(next);
  };

  const handleApplyJson = () => {
    const view = jsonViewRef.current;
    if (!view) return;
    setJsonError(null);
    try {
      const parsed = parseRawScriptJson(view.state.doc.toString());
      setName(parsed.name);
      setDescription(parsed.description);
      setTarget(parsed.target);
      setAllowNetwork(Boolean(parsed.permissions?.network));
      setVersion(parsed.version ?? "1.0.0");
      setAuthor(parsed.author ?? "");
      setInputs(parsed.inputs);
      const nextRawOpts: Record<number, string> = {};
      parsed.inputs.forEach((inp, idx) => {
        if (inp.type === "dropdown" && inp.options) {
          nextRawOpts[idx] = inp.options.join(", ");
        }
      });
      setRawDropdownOptions(nextRawOpts);
      setSampleInput(parsed.sampleInput ?? "");
      setSampleTest(parsed.sampleTest);
      if (parsed.sampleTest?.input) {
        setMockTargetText(parsed.sampleTest.input);
      }
      setCode(parsed.code);
      if (codeViewRef.current) {
        codeViewRef.current.dispatch({
          changes: {
            from: 0,
            to: codeViewRef.current.state.doc.length,
            insert: parsed.code,
          },
        });
      }
      setIsAppliedJson(true);
      window.setTimeout(() => setIsAppliedJson(false), 2000);
    } catch (err) {
      setJsonError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleCopyJson = async () => {
    const text = jsonViewRef.current?.state.doc.toString() ?? "";
    try {
      await navigator.clipboard.writeText(text);
      setIsCopiedJson(true);
      window.setTimeout(() => setIsCopiedJson(false), 1600);
    } catch {
      // Ignore clipboard error
    }
  };

  const activeTabInfo = useMemo(() => {
    const activeTab = tabs.find((t) => t.id === activeTabId) ?? null;
    if (!activeTab) {
      return { name: null as string | null, length: 0, isEmpty: true };
    }
    if (target === "selection") {
      const selLen = (getActiveBridge()?.getSelection() ?? "").length;
      return { name: activeTab.name, length: selLen, isEmpty: selLen === 0 };
    }
    const len = activeTab.content.length;
    return { name: activeTab.name, length: len, isEmpty: len === 0 };
  }, [tabs, activeTabId, target, getActiveBridge]);

  const handleRunTest = async () => {
    const draft = buildDraft();
    setSampleInput(JSON.stringify(testValues));
    const useMock = draft.target !== "none" && testSource === "custom";
    const usedInput =
      draft.target === "none"
        ? ""
        : useMock
          ? mockTargetText
          : draft.target === "selection"
            ? (getActiveBridge()?.getSelection() ?? "")
            : (tabs.find((t) => t.id === activeTabId)?.content ?? "");

    const result = await runScript(
      {
        id: draft.id ?? "draft_test",
        name: draft.name || "Draft Script",
        code: draft.code,
        target: draft.target,
        permissions: draft.permissions,
        inputs: draft.inputs,
      },
      testValues,
      {
        dryRun: true,
        ...(useMock ? { mockTargetText } : {}),
      },
    );

    if (result.success && result.outputContent !== undefined) {
      setSampleTest({
        input: usedInput,
        ...(draft.inputs.length > 0 ? { inputs: { ...testValues } } : {}),
        output: result.outputContent,
      });
    }
  };

  const handleAddInput = () => {
    const nextIdx = inputs.length + 1;
    const newInp: ScriptInputDef = {
      name: `param${nextIdx}`,
      label: `Parameter ${nextIdx}`,
      type: "string",
      required: false,
    };
    setInputs((prev) => [...prev, newInp]);
    setTestValues((prev) => ({ ...prev, [newInp.name]: "" }));
  };

  const handleUpdateInput = (
    idx: number,
    patch: Partial<ScriptInputDef>,
  ) => {
    setInputs((prev) =>
      prev.map((inp, i) => (i === idx ? { ...inp, ...patch } : inp)),
    );
  };

  const handleRemoveInput = (idx: number) => {
    setInputs((prev) => prev.filter((_, i) => i !== idx));
    setRawDropdownOptions((prev) => {
      const next: Record<number, string> = {};
      Object.entries(prev).forEach(([k, v]) => {
        const keyNum = Number(k);
        if (keyNum < idx) next[keyNum] = v;
        else if (keyNum > idx) next[keyNum - 1] = v;
      });
      return next;
    });
  };

  const folderOptions = useMemo(
    () => [
      { value: "__none__", label: "No Folder" },
      ...folders.map((f) => ({ value: f.id, label: f.name })),
    ],
    [folders],
  );

  return (
    <div className="flex flex-col h-full min-h-0 text-[var(--text-main)]">
      {/* Main 2-column Fluent Flat Split Workspace */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:divide-x divide-y lg:divide-y-0 divide-[var(--border-color)] overflow-hidden">
        {/* Left: Code Editor Pane */}
        <div className="flex flex-col min-h-[16rem] lg:min-h-0 bg-[var(--bg-editor)] overflow-hidden">
          <div className="flex items-center justify-between gap-2 px-3 h-9 bg-[var(--bg-toolbar)] border-b border-[var(--border-subtle)] shrink-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <Code2 className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
              <span className="text-[0.6875rem] font-semibold text-[var(--text-main)] truncate">
                run(inputs, context)
              </span>
              {isDirty && (
                <span
                  className="text-[0.625rem] px-1.5 py-0.5 rounded-sm border shrink-0"
                  style={{
                    backgroundColor: "var(--status-warning-bg)",
                    borderColor: "var(--status-warning-border)",
                    color: "var(--status-warning-text)",
                  }}
                >
                  Unsaved
                </span>
              )}
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {engineTier === "ts-ready" ? (
                <span
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[0.625rem] font-medium rounded-sm border shrink-0"
                  style={{
                    backgroundColor: "var(--status-success-bg)",
                    borderColor: "var(--status-success-border)",
                    color: "var(--status-success-text)",
                  }}
                  title="Full TypeScript IntelliSense active (manage or clear in Preferences → Storage)"
                >
                  <Sparkles className="w-2.5 h-2.5" />
                  <span>TS Engine</span>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleEnableTsEngine()}
                  disabled={engineTier === "ts-loading"}
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[0.625rem] font-medium rounded-sm bg-[var(--bg-surface)] hover:bg-[var(--bg-tab-hover)] border border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer disabled:opacity-60 transition-colors shrink-0"
                  title="Using lightweight JS completion. Click to download full TS IntelliSense Engine (~9.8 MB)."
                >
                  {engineTier === "ts-loading" ? (
                    <RefreshCw className="w-2.5 h-2.5 animate-spin text-[var(--accent)]" />
                  ) : (
                    <Sparkles className="w-2.5 h-2.5" />
                  )}
                  <span>
                    {engineTier === "ts-loading"
                      ? engineProgress && engineProgress.totalFiles > 0
                        ? `TS ${engineProgress.loadedFiles}/${engineProgress.totalFiles}`
                        : "TS Loading..."
                      : "JS Lite"}
                  </span>
                </button>
              )}

              <DropdownMenu
                align="right"
                alignGutter={false}
                trigger={
                  <button
                    type="button"
                    className="inline-flex items-center gap-1 px-2 py-0.5 text-[0.6875rem] rounded-sm bg-[var(--bg-surface)] hover:bg-[var(--bg-tab-hover)] border border-[var(--border-color)] text-[var(--accent-blue)] font-medium cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Input</span>
                  </button>
                }
              >
                {inputs.length === 0 ? (
                  <div className="px-3 py-2 text-[0.6875rem] text-[var(--text-muted)]">
                    No inputs defined yet.
                  </div>
                ) : (
                  inputs.map((inp) => (
                    <DropdownMenu.Item
                      key={inp.name}
                      label={`inputs.${inp.name}`}
                      onSelect={() =>
                        insertIntoCodeEditor(`inputs.${inp.name}`)
                      }
                    />
                  ))
                )}
              </DropdownMenu>

              <button
                type="button"
                onClick={() => setIsUtilOpen((prev) => !prev)}
                className={`inline-flex items-center gap-1 px-2 py-0.5 text-[0.6875rem] rounded-sm border font-medium cursor-pointer transition-colors ${
                  isUtilOpen
                    ? "bg-[var(--accent)] border-[var(--accent)] text-[var(--text-on-accent)]"
                    : "bg-[var(--bg-surface)] hover:bg-[var(--bg-tab-hover)] border-[var(--border-color)] text-[var(--accent)]"
                }`}
                title="Browse & insert context.utils helpers"
              >
                <BookOpen className="w-3 h-3" />
                <span>Utils</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const next = !isCodeWrap;
                  setIsCodeWrap(next);
                  setCodeEditorWrap(next);
                }}
                className={`p-1 rounded-sm border cursor-pointer transition-colors ${
                  isCodeWrap
                    ? "bg-[var(--bg-tab-hover)] border-[var(--accent)] text-[var(--accent)]"
                    : "bg-[var(--bg-surface)] border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--text-main)]"
                }`}
                title="Toggle word wrap"
                aria-label="Toggle code word wrap"
              >
                <WrapText className="w-3 h-3" />
              </button>
            </div>
          </div>

          {isUtilOpen ? (
            <div className="flex-1 min-h-0 p-2.5 overflow-hidden flex flex-col gap-2">
              <StdlibReferenceView
                compact
                onInsertSnippet={(snippet) => {
                  insertIntoCodeEditor(snippet);
                  setIsUtilOpen(false);
                }}
              />
            </div>
          ) : (
            <div ref={codeContainerRef} className="flex-1 min-h-0 overflow-hidden" />
          )}
        </div>

        {/* Right: 3-Tab Fluent Flat Inspector */}
        <div className="flex flex-col min-h-[16rem] lg:min-h-0 bg-[var(--bg-surface)] overflow-hidden">
          <div
            role="tablist"
            aria-label="Script inspector tabs"
            className="flex items-stretch px-2 h-9 bg-[var(--bg-toolbar)] border-b border-[var(--border-color)] shrink-0"
          >
            {INSPECTOR_TABS.map(({ value, label, icon: Icon }) => {
              const isSelected = inspectorTab === value;
              return (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => handleSwitchInspectorTab(value)}
                  className={`inline-flex items-center gap-1.5 px-3 text-xs font-medium border-b-2 -mb-px transition-colors cursor-pointer whitespace-nowrap ${
                    isSelected
                      ? "border-[var(--accent)] text-[var(--accent)]"
                      : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-main)]"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{label}</span>
                  {value === "inputs" && inputs.length > 0 && (
                    <span
                      className={`px-1.5 py-0.5 text-[0.625rem] font-semibold leading-none rounded-sm border ${
                        isSelected
                          ? "bg-[var(--accent)]/15 border-[var(--accent)]/40 text-[var(--accent)]"
                          : "bg-[var(--bg-editor)] border-[var(--border-color)] text-[var(--text-muted)]"
                      }`}
                    >
                      {inputs.length}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3 flex flex-col gap-3">
            {/* Tab 1: Config */}
            {inspectorTab === "config" && (
              <div className="flex flex-col gap-3">
                {validationError && (
                  <InlineBanner
                    compact
                    variant="error"
                    message={validationError}
                    onDismiss={() => setValidationError(null)}
                  />
                )}

                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="script-editor-name"
                    className="text-[0.6875rem] font-medium text-[var(--text-muted)]"
                  >
                    Script Name *
                  </label>
                  <input
                    id="script-editor-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Markdown Table Generator"
                    className="w-full px-2.5 py-1.5 text-xs rounded-sm bg-[var(--bg-editor)] border border-[var(--border-color)] text-[var(--text-main)] focus:outline-none focus:border-[var(--accent)]"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="script-editor-desc"
                    className="text-[0.6875rem] font-medium text-[var(--text-muted)]"
                  >
                    Description
                  </label>
                  <input
                    id="script-editor-desc"
                    type="text"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Short summary of what this script does"
                    className="w-full px-2.5 py-1.5 text-xs rounded-sm bg-[var(--bg-editor)] border border-[var(--border-color)] text-[var(--text-main)] focus:outline-none focus:border-[var(--accent)]"
                  />
                </div>

                <div className="flex items-center justify-between gap-2 py-1 border-t border-[var(--border-subtle)]">
                  <span className="text-xs font-medium text-[var(--text-main)]">
                    Target Data
                  </span>
                  <SegmentedControl<ScriptTarget>
                    size="sm"
                    options={TARGET_OPTIONS}
                    value={target}
                    onChange={setTarget}
                    ariaLabel="Script target"
                  />
                </div>

                <div className="border-t border-[var(--border-subtle)]">
                  <SettingSelect
                    label="Folder"
                    description="Organize script inside Scripts menu"
                    value={folderId ?? "__none__"}
                    options={folderOptions}
                    onChange={(val) =>
                      setFolderId(val === "__none__" ? null : val)
                    }
                  />
                </div>

                <div className="border-t border-[var(--border-subtle)]">
                  <ToggleSwitch
                    label="Allow Network Access"
                    description="Enables context.fetch() HTTP requests inside worker"
                    checked={allowNetwork}
                    onChange={setAllowNetwork}
                  />
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1 border-t border-[var(--border-subtle)]">
                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="script-editor-version"
                      className="text-[0.6875rem] text-[var(--text-muted)]"
                    >
                      Version
                    </label>
                    <input
                      id="script-editor-version"
                      type="text"
                      value={version}
                      onChange={(e) => setVersion(e.target.value)}
                      className="w-full px-2 py-1 text-xs rounded-sm bg-[var(--bg-editor)] border border-[var(--border-color)] text-[var(--text-main)] focus:outline-none focus:border-[var(--accent)]"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="script-editor-author"
                      className="text-[0.6875rem] text-[var(--text-muted)]"
                    >
                      Author
                    </label>
                    <input
                      id="script-editor-author"
                      type="text"
                      value={author}
                      onChange={(e) => setAuthor(e.target.value)}
                      className="w-full px-2 py-1 text-xs rounded-sm bg-[var(--bg-editor)] border border-[var(--border-color)] text-[var(--text-main)] focus:outline-none focus:border-[var(--accent)]"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Tab 2: Inputs Builder */}
            {inspectorTab === "inputs" && (
              <div className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[0.6875rem] text-[var(--text-muted)]">
                    Parameters passed to{" "}
                    <code className="font-mono text-[var(--accent)]">
                      inputs.*
                    </code>
                  </span>
                  <button
                    type="button"
                    onClick={handleAddInput}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[0.6875rem] font-medium rounded-sm bg-[var(--bg-editor)] hover:bg-[var(--bg-tab-hover)] border border-[var(--border-color)] text-[var(--accent)] cursor-pointer shrink-0"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Add Input</span>
                  </button>
                </div>

                {inputs.length === 0 ? (
                  <div className="text-[0.6875rem] text-[var(--text-subtle)] px-3 py-4 rounded-sm border border-dashed border-[var(--border-subtle)] text-center">
                    0 inputs — runs in 1 click directly from the menu.
                  </div>
                ) : (
                  <div className="flex flex-col gap-2">
                    {inputs.map((inp, idx) => (
                      <div
                        key={idx}
                        className="flex flex-col gap-1.5 p-2 rounded-sm bg-[var(--bg-editor)] border border-[var(--border-subtle)]"
                      >
                        <div className="grid grid-cols-[1fr_1fr_auto] gap-1.5 items-center">
                          <input
                            type="text"
                            value={inp.name}
                            onChange={(e) =>
                              handleUpdateInput(idx, { name: e.target.value })
                            }
                            placeholder="varName"
                            aria-label={`Input ${idx + 1} variable name`}
                            className="px-2 py-1 text-[0.6875rem] font-mono rounded-sm bg-[var(--bg-surface)] border border-[var(--border-color)] text-[var(--text-main)]"
                          />
                          <input
                            type="text"
                            value={inp.label}
                            onChange={(e) =>
                              handleUpdateInput(idx, {
                                label: e.target.value,
                              })
                            }
                            placeholder="Display Label"
                            aria-label={`Input ${idx + 1} label`}
                            className="px-2 py-1 text-[0.6875rem] rounded-sm bg-[var(--bg-surface)] border border-[var(--border-color)] text-[var(--text-main)]"
                          />
                          <button
                            type="button"
                            onClick={() => handleRemoveInput(idx)}
                            aria-label={`Remove input ${inp.name}`}
                            className="p-1 text-[var(--text-muted)] hover:text-[var(--status-danger-text)] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <SettingSelect<ScriptInputType>
                            label="Type"
                            value={inp.type}
                            options={INPUT_TYPE_OPTIONS}
                            onChange={(nextType) =>
                              handleUpdateInput(idx, { type: nextType })
                            }
                          />
                          <label className="inline-flex items-center gap-1 text-[0.6875rem] text-[var(--text-muted)] cursor-pointer shrink-0">
                            <input
                              type="checkbox"
                              checked={Boolean(inp.required)}
                              onChange={(e) =>
                                handleUpdateInput(idx, {
                                  required: e.target.checked,
                                })
                              }
                              className="accent-[var(--accent)]"
                            />
                            <span>Req</span>
                          </label>
                        </div>

                        {inp.type === "dropdown" && (
                          <input
                            type="text"
                            value={
                              rawDropdownOptions[idx] ??
                              (inp.options ?? []).join(", ")
                            }
                            onChange={(e) => {
                              const text = e.target.value;
                              setRawDropdownOptions((prev) => ({
                                ...prev,
                                [idx]: text,
                              }));
                              handleUpdateInput(idx, {
                                options: text
                                  .split(",")
                                  .map((s) => s.trim())
                                  .filter(Boolean),
                              });
                            }}
                            placeholder="Option A, Option B, Option C"
                            className="w-full px-2 py-1 text-[0.6875rem] rounded-sm bg-[var(--bg-surface)] border border-[var(--border-color)] text-[var(--text-main)]"
                          />
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Tab 3: Test Run (Dry-Run Side-by-Side) */}
            {inspectorTab === "test" && (
              <div className="flex flex-col gap-3 h-full">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[0.6875rem] text-[var(--text-muted)]">
                    Dry-run inside worker without modifying open tabs.
                  </span>
                  {isRunning ? (
                    <button
                      type="button"
                      onClick={abortRun}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[0.6875rem] font-semibold rounded-sm border cursor-pointer shrink-0"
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
                      onClick={() => void handleRunTest()}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[0.6875rem] font-semibold rounded-sm bg-[var(--accent)] text-[var(--text-on-accent)] hover:brightness-110 cursor-pointer shrink-0"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      <span>Run Test</span>
                    </button>
                  )}
                </div>

                {target !== "none" && (
                  <div className="flex flex-col gap-2 pb-2 border-b border-[var(--border-subtle)]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[0.6875rem] font-medium text-[var(--text-main)]">
                        Test Input
                      </span>
                      <SegmentedControl<TestInputSource>
                        size="sm"
                        options={TEST_SOURCE_OPTIONS.map((opt) =>
                          opt.value === "active"
                            ? {
                                value: opt.value,
                                label:
                                  target === "selection"
                                    ? "Selection"
                                    : "Active Tab",
                              }
                            : opt,
                        )}
                        value={testSource}
                        onChange={setTestSource}
                        ariaLabel="Test input source"
                      />
                    </div>

                    {testSource === "active" ? (
                      activeTabInfo.isEmpty ? (
                        <InlineBanner
                          compact
                          variant="warning"
                          message={
                            target === "selection"
                              ? "No text selected in the active tab. Switch to Custom Text to test with sample input."
                              : activeTabInfo.name
                                ? `Active tab "${activeTabInfo.name}" is empty. Switch to Custom Text to test with sample input.`
                                : "No tab is open. Switch to Custom Text to test with sample input."
                          }
                        />
                      ) : (
                        <span className="text-[0.6875rem] text-[var(--text-muted)]">
                          Using{" "}
                          <span className="font-medium text-[var(--text-main)]">
                            {target === "selection" ? "selection from " : ""}
                            {activeTabInfo.name}
                          </span>{" "}
                          ({activeTabInfo.length.toLocaleString()} chars)
                        </span>
                      )
                    ) : (
                      <textarea
                        value={mockTargetText}
                        onChange={(e) => setMockTargetText(e.target.value)}
                        rows={3}
                        placeholder={
                          target === "selection"
                            ? "Paste sample selected text to test..."
                            : "Paste sample tab content to test..."
                        }
                        aria-label="Custom test input text"
                        disabled={isRunning}
                        className="w-full px-2.5 py-1.5 text-[0.6875rem] font-mono rounded-sm bg-[var(--bg-editor)] border border-[var(--border-color)] text-[var(--text-main)] focus:outline-none focus:border-[var(--accent)] resize-y min-h-[4rem] max-h-40 disabled:opacity-60"
                      />
                    )}
                  </div>
                )}

                <ScriptInputForm
                  compact
                  inputs={inputs}
                  values={testValues}
                  onChange={(k, v) =>
                    setTestValues((prev) => ({ ...prev, [k]: v }))
                  }
                  disabled={isRunning}
                />

                {lastResult && (
                  <div className="flex flex-col gap-2 pt-1">
                    <InlineBanner
                      compact
                      variant={
                        lastResult.aborted
                          ? "warning"
                          : lastResult.success
                            ? "success"
                            : "error"
                      }
                      message={
                        lastResult.aborted
                          ? "Test run cancelled."
                          : lastResult.success
                            ? `Passed in ${lastResult.durationMs}ms (mode: ${lastResult.mutationMode ?? "none"})`
                            : `${lastResult.error || "Failed"} (${lastResult.durationMs}ms)`
                      }
                    />

                    {lastResult.outputContent && (
                      <div className="flex flex-col gap-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[0.625rem] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                            Output Preview
                          </span>
                          {lastResult.success && (
                            <span
                              className="inline-flex items-center gap-1 text-[0.625rem] text-[var(--status-success-text)]"
                              title="Automatically updated as this script's sample test (click Save Script to persist)"
                            >
                              <Check className="w-2.5 h-2.5" />
                              <span>Sample updated</span>
                            </span>
                          )}
                        </div>
                        <pre className="p-2 rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-editor)] text-[0.6875rem] font-mono max-h-40 overflow-auto whitespace-pre-wrap break-words select-text text-[var(--text-highlight)]">
                          {lastResult.outputContent}
                        </pre>
                      </div>
                    )}

                    {lastResult.logs.length > 0 && (
                      <div className="flex flex-col gap-1">
                        <span className="text-[0.625rem] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                          Logs
                        </span>
                        <pre className="p-2 rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-editor)] text-[0.6875rem] font-mono max-h-32 overflow-auto whitespace-pre-wrap break-words select-text text-[var(--text-muted)]">
                          {lastResult.logs.join("\n")}
                        </pre>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Tab 3: JSON Mode (kept mounted for CodeMirror instance) */}
            <div
              className={
                inspectorTab === "json"
                  ? "flex flex-col gap-2 flex-1 min-h-0"
                  : "hidden"
              }
            >
              <div className="flex items-center justify-between gap-2 shrink-0">
                <span className="text-[0.6875rem] text-[var(--text-muted)]">
                  Scripta v2 raw schema
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      const next = !isJsonWrap;
                      setIsJsonWrap(next);
                      setJsonEditorWrap(next);
                    }}
                    className="p-1 rounded-sm border border-[var(--border-color)] bg-[var(--bg-editor)] text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
                    title="Toggle word wrap"
                  >
                    <WrapText className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopyJson()}
                    className="inline-flex items-center gap-1 px-2 py-0.5 text-[0.6875rem] rounded-sm border border-[var(--border-color)] bg-[var(--bg-editor)] text-[var(--text-main)] hover:bg-[var(--bg-tab-hover)] cursor-pointer"
                  >
                    {isCopiedJson ? (
                      <Check className="w-3 h-3 text-[var(--status-success-text)]" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    <span>{isCopiedJson ? "Copied" : "Copy"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleApplyJson}
                    className="inline-flex items-center gap-1 px-2 py-0.5 text-[0.6875rem] font-semibold rounded-sm bg-[var(--accent)] text-[var(--text-on-accent)] hover:brightness-110 cursor-pointer"
                  >
                    <span>{isAppliedJson ? "Applied" : "Apply"}</span>
                  </button>
                </div>
              </div>

              {jsonError && (
                <InlineBanner
                  compact
                  variant="error"
                  message={jsonError}
                  onDismiss={() => setJsonError(null)}
                />
              )}

              <div
                ref={jsonContainerRef}
                className="flex-1 min-h-[12rem] border border-[var(--border-color)] rounded-sm overflow-hidden bg-[var(--bg-editor)]"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Flush Footer Actions */}
      <div className="flex items-center justify-between gap-2 px-4 py-2.5 bg-[var(--bg-toolbar)] border-t border-[var(--border-color)] shrink-0">
        <span className="text-[0.6875rem] text-[var(--text-subtle)] hidden sm:inline">
          Tip: Press <kbd className="px-1 py-0.5 rounded bg-[var(--bg-editor)] border border-[var(--border-subtle)] font-mono">Ctrl+S</kbd> to save quickly.
        </span>

        <div className="flex items-center gap-2 ml-auto">
          <button
            type="button"
            onClick={() => void handleCancel()}
            className="px-3 py-1.5 text-xs rounded-sm bg-[var(--bg-surface)] hover:bg-[var(--bg-tab-hover)] border border-[var(--border-color)] text-[var(--text-main)] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={() => void handleSave()}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold rounded-sm bg-[var(--accent)] text-[var(--text-on-accent)] hover:brightness-110 disabled:opacity-60 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{isSaving ? "Saving..." : "Save Script"}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
