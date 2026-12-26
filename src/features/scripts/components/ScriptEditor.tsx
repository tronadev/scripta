import React, { useState, useMemo } from "react";
import { javascript } from "@codemirror/lang-javascript";
import { json } from "@codemirror/lang-json";
import { useEmbeddedCodeMirror } from "../hooks/useEmbeddedCodeMirror";
import type {
  ScriptMetadata,
  ScriptInputDef,
  ScriptFunction,
  ScriptTarget,
  ScriptEmbeddedFunction,
  ScriptExecutionContextTab,
} from "../types/script.types";
import { useScriptStore } from "../store/scriptStore";
import { useEditorStore } from "../../tabs/store";
import { useSettingsStore } from "../../settings/store/settingsStore";
import { dialog } from "../../../shared/dialog/dialogStore";
import { JsonModeEditor } from "./common/JsonModeEditor";
import { ScriptService } from "../services/scriptService";
import { ScriptInfoTab } from "./script-editor/ScriptInfoTab";
import { ScriptCodeTab } from "./script-editor/ScriptCodeTab";
import { ScriptFunctionsTab } from "./script-editor/ScriptFunctionsTab";
import { ScriptMetadataTab } from "./script-editor/ScriptMetadataTab";
import { FunctionPreviewModal } from "./script-editor/FunctionPreviewModal";

interface ScriptEditorProps {
  script?: ScriptMetadata;
  onSave: (script: ScriptMetadata) => void;
  onCancel: () => void;
}

const DEFAULT_SCRIPT_CODE = `// Entry point: runs in a background Web Worker
// Available in context:
// - context.target: 'tab' | 'selection'
// - context.targetText: content of target (full tab content or highlighted text)
// - context.selectedText: text selected by user (if any)
// - context.currentTab: { id, name, content, language, selectedText }
// - context.getTab(nameOrId): get another open tab
// - context.getAllTabs(): array of open tabs
// - context.createTab(name, content): create a new tab with results
// - context.replaceCurrentTab(content): modify current tab directly
// - context.log(...args): output messages to the execution log
// - context.functions: map of selected helper functions
// - context.fetch: async HTTP fetch

async function run(inputs, context) {
  context.log("Executing script...");
  
  // Example: Read from target text (tab content or selection)
  const text = context.targetText || (context.currentTab ? context.currentTab.content : '');
  context.log("Processing text of length:", text.length);

  // Generate output
  context.createTab("Output", text);
}
`;

export const ScriptEditor: React.FC<ScriptEditorProps> = ({
  script,
  onSave,
  onCancel,
}) => {
  const [editorTab, setEditorTab] = useState<
    "info" | "script" | "functions" | "metadata" | "json"
  >("info");

  const [currentCode, setCurrentCode] = useState(
    script?.code || DEFAULT_SCRIPT_CODE,
  );

  // Tab 1: Info & Inputs
  const [name, setName] = useState(script?.name || "");
  const [target, setTarget] = useState<ScriptTarget>(script?.target || "tab");
  const [group, setGroup] = useState(script?.group || "");
  const [description, setDescription] = useState(script?.description || "");
  const [inputs, setInputs] = useState<ScriptInputDef[]>(script?.inputs || []);
  const [rawDropdownOptions, setRawDropdownOptions] = useState<
    Record<number, string>
  >({});

  // Tab 3: Embedded Functions
  const [embeddedFunctions, setEmbeddedFunctions] = useState<
    ScriptEmbeddedFunction[]
  >(() => {
    if (script?.functions && script.functions.length > 0) {
      return script.functions;
    }
    // Fallback migration from usedFunctionIds
    if (script?.usedFunctionIds && script.usedFunctionIds.length > 0) {
      const allFns = useScriptStore.getState().functions;
      return script.usedFunctionIds
        .map((id) => allFns.find((f) => f.id === id))
        .filter((f): f is ScriptFunction => Boolean(f))
        .map((f) => ({
          id: f.id,
          name: f.name,
          description: f.description,
          params: f.params,
          paramDefs: f.paramDefs,
          code: f.code,
          source: f.isBuiltin ? ("builtin" as const) : ("custom" as const),
        }));
    }
    return [];
  });

  // Tab 4: Metadata
  const [version, setVersion] = useState(script?.version || "1.0.0");
  const [author, setAuthor] = useState(script?.author || "");
  const [sampleInput, setSampleInput] = useState(script?.sampleInput || "");
  const [sampleOutput, setSampleOutput] = useState(script?.sampleOutput || "");

  // Test Run State in Metadata Tab
  const [isRunningTest, setIsRunningTest] = useState(false);
  const [testError, setTestError] = useState<string | null>(null);
  const [lastExecutedSuccess, setLastExecutedSuccess] = useState(
    Boolean(script?.sampleOutput),
  );

  // Tab 5: JSON Mode State
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [isCopiedJson, setIsCopiedJson] = useState(false);
  const [isAppliedJson, setIsAppliedJson] = useState(false);
  const [isWordWrap, setIsWordWrap] = useState(false);

  // Preview Function Modal State
  const [previewFunction, setPreviewFunction] =
    useState<ScriptEmbeddedFunction | null>(null);

  // Dropdowns in Script Code tab: Functions & Variables
  const [isImportMenuOpen, setIsImportMenuOpen] = useState(false);
  const [isVarMenuOpen, setIsVarMenuOpen] = useState(false);
  const [fnSearchQuery, setFnSearchQuery] = useState("");
  const [fnSourceFilter, setFnSourceFilter] = useState("all");

  const allStandaloneFunctions = useScriptStore((state) => state.functions);
  const allWorkspaceScripts = useScriptStore((state) => state.scripts);
  const themeMode = useSettingsStore((state) => state.settings.theme);
  const tabs = useEditorStore((state) => state.tabs);
  const activeTabId = useEditorStore((state) => state.activeTabId);

  const { containerRef: editorContainerRef, viewRef: editorViewRef } =
    useEmbeddedCodeMirror({
      initialDoc: script?.code || DEFAULT_SCRIPT_CODE,
      languageExtension: javascript(),
      themeMode,
      onDocChange: setCurrentCode,
    });

  const {
    containerRef: jsonContainerRef,
    viewRef: jsonViewRef,
    setWordWrap: setJsonWordWrap,
  } = useEmbeddedCodeMirror({
    initialDoc: "{}",
    languageExtension: json(),
    themeMode,
  });

  // Toggle Word Wrap for JSON editor
  const handleToggleWordWrap = () => {
    const nextWrap = !isWordWrap;
    setIsWordWrap(nextWrap);
    setJsonWordWrap(nextWrap);
  };

  // Unused function detection based on currentCode state
  const { used: usedFunctions } = useMemo(() => {
    return ScriptService.findUnusedFunctions(currentCode, embeddedFunctions);
  }, [currentCode, embeddedFunctions]);

  // Candidate functions for Call Helper Function dropdown
  const availableCandidateFunctions = useMemo(() => {
    const list: Array<{
      id: string;
      name: string;
      params: string[];
      description: string;
      source: "builtin" | "custom" | "script";
      sourceScriptName?: string;
      sourceScriptId?: string;
      code: string;
    }> = [];

    // 1. Standalone functions
    for (const fn of allStandaloneFunctions) {
      list.push({
        id: fn.id,
        name: fn.name,
        params: fn.params,
        description: fn.description,
        source: fn.isBuiltin ? "builtin" : "custom",
        code: fn.code,
      });
    }

    // 2. Functions from other scripts
    for (const sc of allWorkspaceScripts) {
      if (sc.id === script?.id) continue;
      if (sc.functions && sc.functions.length > 0) {
        for (const sfn of sc.functions) {
          if (!list.some((existing) => existing.name === sfn.name)) {
            list.push({
              id: `${sc.id}_${sfn.name}`,
              name: sfn.name,
              params: sfn.params,
              description:
                sfn.description || `Borrowed from script "${sc.name}"`,
              source: "script",
              sourceScriptName: sc.name,
              sourceScriptId: sc.id,
              code: sfn.code,
            });
          }
        }
      }
    }

    return list;
  }, [allStandaloneFunctions, allWorkspaceScripts, script?.id]);

  // Filter candidate functions by source & query
  const filteredCandidateFunctions = useMemo(() => {
    const q = fnSearchQuery.toLowerCase().trim();
    return availableCandidateFunctions.filter((fn) => {
      // Source filter
      if (fnSourceFilter === "builtin" && fn.source !== "builtin") return false;
      if (fnSourceFilter === "custom" && fn.source !== "custom") return false;
      if (
        fnSourceFilter.startsWith("script:") &&
        fn.sourceScriptId !== fnSourceFilter.replace("script:", "")
      ) {
        return false;
      }

      // Keyword query
      if (q) {
        return (
          fn.name.toLowerCase().includes(q) ||
          fn.description.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [availableCandidateFunctions, fnSearchQuery, fnSourceFilter]);

  // Input Parameter Handlers
  const handleAddInput = () => {
    const newInput: ScriptInputDef = {
      name: `input_${inputs.length + 1}`,
      label: `Input ${inputs.length + 1}`,
      type: "string",
      required: false,
    };
    setInputs([...inputs, newInput]);
  };

  const handleUpdateInput = (
    index: number,
    updates: Partial<ScriptInputDef>,
  ) => {
    const next = [...inputs];
    next[index] = { ...next[index], ...updates };
    setInputs(next);
  };

  const handleRemoveInput = (index: number) => {
    setInputs(inputs.filter((_, i) => i !== index));
    setRawDropdownOptions((prev) => {
      const next: Record<number, string> = {};
      Object.keys(prev).forEach((k) => {
        const keyNum = Number(k);
        if (keyNum < index) next[keyNum] = prev[keyNum];
        else if (keyNum > index) next[keyNum - 1] = prev[keyNum];
      });
      return next;
    });
  };

  // Helper: insert function snippet into CodeMirror editor at cursor & auto-add to embedded functions
  const handleInsertFunctionCode = (
    fn: (typeof availableCandidateFunctions)[0],
  ) => {
    // 1. Auto-add to embeddedFunctions if not already present
    if (!embeddedFunctions.some((e) => e.name === fn.name)) {
      const newEmbedded: ScriptEmbeddedFunction = {
        id: fn.id,
        name: fn.name,
        description: fn.description,
        params: fn.params,
        code: fn.code,
        source: fn.source,
        sourceScriptId: fn.sourceScriptId,
        sourceScriptName: fn.sourceScriptName,
      };
      setEmbeddedFunctions((prev) => [...prev, newEmbedded]);
    }

    // 2. Insert snippet at cursor
    if (editorViewRef.current) {
      const view = editorViewRef.current;
      const cursor = view.state.selection.main.head;
      const snippet = `await context.functions.${fn.name}(${fn.params.join(", ")})`;

      view.dispatch({
        changes: { from: cursor, insert: snippet },
        selection: { anchor: cursor + snippet.length },
      });
      view.focus();
    }

    setIsImportMenuOpen(false);
  };

  // Helper: insert input variable access snippet at cursor
  const handleInsertInputVariable = (inpName: string) => {
    if (editorViewRef.current) {
      const view = editorViewRef.current;
      const cursor = view.state.selection.main.head;
      const snippet = `inputs.${inpName}`;

      view.dispatch({
        changes: { from: cursor, insert: snippet },
        selection: { anchor: cursor + snippet.length },
      });
      view.focus();
    }

    setIsVarMenuOpen(false);
  };

  // Remove function from embedded list
  const handleRemoveEmbeddedFunction = (fnName: string) => {
    setEmbeddedFunctions((prev) => prev.filter((f) => f.name !== fnName));
  };

  // Generate Sample Input snippet with type comments and descriptions
  const handleGenerateSampleInput = () => {
    const template = ScriptService.generateSampleInputTemplate(inputs);
    setSampleInput(template);
    setLastExecutedSuccess(false);
    setTestError(null);
  };

  // Test Run Script with Sample Input
  const handleRunTest = async () => {
    setTestError(null);
    setIsRunningTest(true);

    const code = editorViewRef.current
      ? editorViewRef.current.state.doc.toString()
      : script?.code || DEFAULT_SCRIPT_CODE;

    const draftScript: ScriptMetadata = {
      id: script?.id || "draft_script",
      name: name.trim() || "Untitled Script",
      description: description.trim(),
      version: version.trim(),
      author: author.trim(),
      group: group.trim() || undefined,
      target,
      inputs,
      functions: embeddedFunctions,
      code,
      createdAt: script?.createdAt || Date.now(),
      updatedAt: Date.now(),
    };

    const contextTabs: ScriptExecutionContextTab[] = tabs.map((t) => ({
      id: t.id,
      name: t.name,
      content: t.content,
      language: t.language,
      selectedText:
        t.id === activeTabId
          ? window.getSelection()?.toString() || ""
          : undefined,
    }));

    try {
      const res = await ScriptService.executeTestRun(
        draftScript,
        sampleInput,
        contextTabs,
        activeTabId,
      );

      if (res.success) {
        let outputDisplay = "";
        if (res.outputContent) {
          outputDisplay = res.outputContent;
        } else if (res.logs && res.logs.length > 0) {
          outputDisplay = res.logs.join("\n");
        } else {
          outputDisplay = "[Script executed successfully with no output]";
        }

        setSampleOutput(outputDisplay);
        setLastExecutedSuccess(true);
      } else {
        setTestError(res.error || "Script execution failed");
        setSampleOutput("");
        setLastExecutedSuccess(false);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setTestError(msg);
      setSampleOutput("");
      setLastExecutedSuccess(false);
    } finally {
      setIsRunningTest(false);
    }
  };

  // Helper to generate raw JSON string
  const generateRawJsonString = () => {
    const code = editorViewRef.current
      ? editorViewRef.current.state.doc.toString()
      : script?.code || DEFAULT_SCRIPT_CODE;

    return ScriptService.toRawJsonString({
      name,
      description,
      author,
      version,
      group: group.trim() || undefined,
      target,
      inputs,
      functions: embeddedFunctions,
      sampleInput,
      code,
    });
  };

  // Sync state to JSON CodeMirror whenever switching to JSON tab
  const handleSwitchTab = (
    tab: "info" | "script" | "functions" | "metadata" | "json",
  ) => {
    if (tab === "json" && jsonViewRef.current) {
      const jsonStr = generateRawJsonString();
      jsonViewRef.current.dispatch({
        changes: {
          from: 0,
          to: jsonViewRef.current.state.doc.length,
          insert: jsonStr,
        },
      });
      setJsonError(null);
      setIsAppliedJson(false);
    }
    setEditorTab(tab);
  };

  // Copy JSON to clipboard
  const handleCopyJson = async () => {
    const textToCopy = jsonViewRef.current
      ? jsonViewRef.current.state.doc.toString()
      : generateRawJsonString();

    try {
      await navigator.clipboard.writeText(textToCopy);
      setIsCopiedJson(true);
      setTimeout(() => setIsCopiedJson(false), 2000);
    } catch {
      // Fallback
    }
  };

  // Apply JSON edits back to Form State & Trigger Test Run if sampleInput exists
  const handleApplyJson = async () => {
    if (!jsonViewRef.current) return;
    setJsonError(null);

    const jsonText = jsonViewRef.current.state.doc.toString();
    try {
      const parsed = ScriptService.parseRawJson(jsonText);

      // Resolve embedded functions
      const resolvedFunctions = ScriptService.resolveEmbeddedFunctions(
        parsed.functions,
        allStandaloneFunctions,
        allWorkspaceScripts,
        embeddedFunctions,
      );

      // Update Form State
      setName(parsed.name);
      setDescription(parsed.description);
      setVersion(parsed.version);
      setAuthor(parsed.author);
      setGroup(parsed.group || "");
      setTarget(parsed.target || "tab");
      setInputs(parsed.inputs);
      setEmbeddedFunctions(resolvedFunctions);
      setSampleInput(parsed.sampleInput);

      // Update Code in Script Code editor
      const newCode = parsed.code || DEFAULT_SCRIPT_CODE;
      setCurrentCode(newCode);
      if (editorViewRef.current) {
        editorViewRef.current.dispatch({
          changes: {
            from: 0,
            to: editorViewRef.current.state.doc.length,
            insert: newCode,
          },
        });
      }

      // Auto-run test if sampleInput is present
      if (parsed.sampleInput.trim().length > 0) {
        setIsRunningTest(true);
        setTestError(null);

        const draftScript: ScriptMetadata = {
          id: script?.id || "draft_script",
          name: parsed.name,
          description: parsed.description,
          version: parsed.version,
          author: parsed.author,
          group: parsed.group,
          target: parsed.target,
          inputs: parsed.inputs,
          functions: resolvedFunctions,
          code: newCode,
          createdAt: script?.createdAt || Date.now(),
          updatedAt: Date.now(),
        };

        const contextTabs: ScriptExecutionContextTab[] = tabs.map((t) => ({
          id: t.id,
          name: t.name,
          content: t.content,
          language: t.language,
          selectedText:
            t.id === activeTabId
              ? window.getSelection()?.toString() || ""
              : undefined,
        }));

        try {
          const res = await ScriptService.executeTestRun(
            draftScript,
            parsed.sampleInput,
            contextTabs,
            activeTabId,
          );
          if (res.success) {
            setSampleOutput(
              res.outputContent ||
                res.logs.join("\n") ||
                "[Executed successfully]",
            );
            setLastExecutedSuccess(true);
          } else {
            setTestError(`Auto-run error: ${res.error}`);
            setSampleOutput("");
            setLastExecutedSuccess(false);
          }
        } finally {
          setIsRunningTest(false);
        }
      } else {
        setSampleOutput("");
        setLastExecutedSuccess(false);
      }

      setIsAppliedJson(true);
      setTimeout(() => setIsAppliedJson(false), 2500);
    } catch (parseErr) {
      setJsonError(
        parseErr instanceof Error ? parseErr.message : String(parseErr),
      );
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setEditorTab("info");
      await dialog.alert({
        title: "Validation Error",
        message: "Please enter a script name in the Info & Input tab",
        variant: "warning",
      });
      return;
    }

    const code = editorViewRef.current
      ? editorViewRef.current.state.doc.toString()
      : DEFAULT_SCRIPT_CODE;

    const metadata: ScriptMetadata = {
      id:
        script?.id ||
        `script_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name: name.trim(),
      description: description.trim(),
      version: version.trim(),
      author: author.trim(),
      group: group.trim() || undefined,
      target,
      inputs,
      functions: embeddedFunctions,
      usedFunctionIds: embeddedFunctions.map((f) => f.id),
      sampleInput: lastExecutedSuccess
        ? sampleInput.trim() || undefined
        : undefined,
      sampleOutput: lastExecutedSuccess ? sampleOutput || undefined : undefined,
      code,
      createdAt: script?.createdAt || Date.now(),
      updatedAt: Date.now(),
    };

    onSave(metadata);
  };

  return (
    <form
      onSubmit={handleSubmit}
      style={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        color: "var(--text-main)",
      }}
    >
      {/* 5 Sub-tabs Header */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "4px",
          borderBottom: "1px solid var(--border-color)",
          paddingBottom: "8px",
          marginBottom: "12px",
        }}
      >
        <button
          type="button"
          onClick={() => handleSwitchTab("info")}
          style={{
            padding: "5px 14px",
            fontSize: "12px",
            borderRadius: "4px",
            cursor: "pointer",
            border: "none",
            backgroundColor:
              editorTab === "info" ? "var(--accent)" : "var(--bg-editor)",
            color:
              editorTab === "info"
                ? "var(--text-on-accent)"
                : "var(--text-muted)",
            fontWeight: editorTab === "info" ? 600 : 400,
          }}
        >
          Info & Input
        </button>

        <button
          type="button"
          onClick={() => handleSwitchTab("script")}
          style={{
            padding: "5px 14px",
            fontSize: "12px",
            borderRadius: "4px",
            cursor: "pointer",
            border: "none",
            backgroundColor:
              editorTab === "script" ? "var(--accent)" : "var(--bg-editor)",
            color:
              editorTab === "script"
                ? "var(--text-on-accent)"
                : "var(--text-muted)",
            fontWeight: editorTab === "script" ? 600 : 400,
          }}
        >
          Script Code
        </button>

        <button
          type="button"
          onClick={() => handleSwitchTab("functions")}
          style={{
            padding: "5px 14px",
            fontSize: "12px",
            borderRadius: "4px",
            cursor: "pointer",
            border: "none",
            backgroundColor:
              editorTab === "functions" ? "var(--accent)" : "var(--bg-editor)",
            color:
              editorTab === "functions"
                ? "var(--text-on-accent)"
                : "var(--text-muted)",
            fontWeight: editorTab === "functions" ? 600 : 400,
            display: "flex",
            alignItems: "center",
            gap: "5px",
          }}
        >
          <span>Functions</span>
          <span
            style={{
              fontSize: "10px",
              padding: "1px 5px",
              borderRadius: "10px",
              backgroundColor:
                editorTab === "functions"
                  ? "rgba(255, 255, 255, 0.25)"
                  : "var(--bg-surface)",
            }}
          >
            {embeddedFunctions.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => handleSwitchTab("metadata")}
          style={{
            padding: "5px 14px",
            fontSize: "12px",
            borderRadius: "4px",
            cursor: "pointer",
            border: "none",
            backgroundColor:
              editorTab === "metadata" ? "var(--accent)" : "var(--bg-editor)",
            color:
              editorTab === "metadata"
                ? "var(--text-on-accent)"
                : "var(--text-muted)",
            fontWeight: editorTab === "metadata" ? 600 : 400,
          }}
        >
          Metadata
        </button>

        <button
          type="button"
          onClick={() => handleSwitchTab("json")}
          style={{
            padding: "5px 14px",
            fontSize: "12px",
            borderRadius: "4px",
            cursor: "pointer",
            border: "none",
            backgroundColor:
              editorTab === "json" ? "var(--accent)" : "var(--bg-editor)",
            color:
              editorTab === "json"
                ? "var(--text-on-accent)"
                : "var(--text-muted)",
            fontWeight: editorTab === "json" ? 600 : 400,
          }}
        >
          JSON Mode
        </button>
      </div>

      {/* Tab 1: Info & Input */}
      <ScriptInfoTab
        isActive={editorTab === "info"}
        name={name}
        target={target}
        description={description}
        inputs={inputs}
        rawDropdownOptions={rawDropdownOptions}
        onChangeName={setName}
        onChangeTarget={setTarget}
        onChangeDescription={setDescription}
        onAddInput={handleAddInput}
        onUpdateInput={handleUpdateInput}
        onRemoveInput={handleRemoveInput}
        onChangeRawDropdownOption={(idx, text) => {
          setRawDropdownOptions((prev) => ({ ...prev, [idx]: text }));
          const opts = text
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean);
          handleUpdateInput(idx, { options: opts });
        }}
      />

      {/* Tab 2: Script Code */}
      <ScriptCodeTab
        isActive={editorTab === "script"}
        editorContainerRef={editorContainerRef}
        inputs={inputs}
        embeddedFunctions={embeddedFunctions}
        allWorkspaceScripts={allWorkspaceScripts}
        currentScriptId={script?.id}
        filteredCandidateFunctions={filteredCandidateFunctions}
        isVarMenuOpen={isVarMenuOpen}
        isImportMenuOpen={isImportMenuOpen}
        fnSearchQuery={fnSearchQuery}
        fnSourceFilter={fnSourceFilter}
        onToggleVarMenu={() => {
          setIsVarMenuOpen(!isVarMenuOpen);
          setIsImportMenuOpen(false);
        }}
        onToggleImportMenu={() => {
          setIsImportMenuOpen(!isImportMenuOpen);
          setIsVarMenuOpen(false);
        }}
        onChangeFnSearchQuery={setFnSearchQuery}
        onChangeFnSourceFilter={setFnSourceFilter}
        onInsertInputVariable={handleInsertInputVariable}
        onInsertFunctionCode={handleInsertFunctionCode}
      />

      {/* Tab 3: Functions */}
      <ScriptFunctionsTab
        isActive={editorTab === "functions"}
        embeddedFunctions={embeddedFunctions}
        usedFunctions={usedFunctions}
        allStandaloneFunctions={allStandaloneFunctions}
        allWorkspaceScripts={allWorkspaceScripts}
        onSwitchToScriptTab={() => setEditorTab("script")}
        onPreviewFunction={setPreviewFunction}
        onRemoveFunction={handleRemoveEmbeddedFunction}
      />

      {/* Tab 4: Metadata */}
      <ScriptMetadataTab
        isActive={editorTab === "metadata"}
        group={group}
        version={version}
        author={author}
        sampleInput={sampleInput}
        sampleOutput={sampleOutput}
        isRunningTest={isRunningTest}
        isVerified={lastExecutedSuccess && Boolean(sampleOutput)}
        testError={testError}
        onChangeGroup={setGroup}
        onChangeVersion={setVersion}
        onChangeAuthor={setAuthor}
        onChangeSampleInput={(val) => {
          setSampleInput(val);
          setLastExecutedSuccess(false);
        }}
        onGenerateSampleInput={handleGenerateSampleInput}
        onRunTest={handleRunTest}
      />

      {/* Tab 5: JSON Mode */}
      <div
        style={{
          display: editorTab === "json" ? "flex" : "none",
          flexDirection: "column",
          gap: "8px",
          flex: 1,
          overflow: "hidden",
        }}
      >
        <JsonModeEditor
          title="Raw Script Definition (JSON)"
          subtitle="Edit raw JSON and click 'Apply' to sync back with form and auto-verify."
          readOnly={false}
          onCopy={handleCopyJson}
          isCopied={isCopiedJson}
          onApply={handleApplyJson}
          isApplying={isRunningTest}
          isApplied={isAppliedJson}
          error={jsonError}
          editorRef={jsonContainerRef}
          isWordWrap={isWordWrap}
          onToggleWordWrap={handleToggleWordWrap}
        />
      </div>

      {/* View Function Modal */}
      {previewFunction && (
        <FunctionPreviewModal
          previewFunction={previewFunction}
          onClose={() => setPreviewFunction(null)}
        />
      )}

      {/* Footer Action Buttons */}
      <div
        style={{
          display: "flex",
          justifyContent: "flex-end",
          gap: "8px",
          paddingTop: "12px",
          borderTop: "1px solid var(--border-color)",
          marginTop: "12px",
        }}
      >
        <button
          type="button"
          onClick={onCancel}
          style={{
            padding: "6px 14px",
            fontSize: "12px",
            cursor: "pointer",
            backgroundColor: "var(--bg-surface)",
            border: "1px solid var(--border-color)",
            color: "var(--text-main)",
            borderRadius: "4px",
          }}
        >
          Cancel
        </button>
        <button
          type="submit"
          style={{
            padding: "6px 16px",
            fontSize: "12px",
            fontWeight: 600,
            cursor: "pointer",
            backgroundColor: "var(--accent)",
            border: "none",
            color: "var(--text-on-accent)",
            borderRadius: "4px",
          }}
        >
          Save Script
        </button>
      </div>
    </form>
  );
};
