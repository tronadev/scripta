import React, { useState } from "react";
import { javascript } from "@codemirror/lang-javascript";
import { json } from "@codemirror/lang-json";
import { useEmbeddedCodeMirror } from "../hooks/useEmbeddedCodeMirror";
import type {
  ScriptFunction,
  ScriptFunctionParamDef,
} from "../types/script.types";
import { useSettingsStore } from "../../settings/store/settingsStore";
import { useScriptStore } from "../store/scriptStore";
import { dialog } from "../../../shared/dialog/dialogStore";
import { FunctionService } from "../services/functionService";
import { JsonModeEditor } from "./common/JsonModeEditor";
import { FunctionInfoTab } from "./function-editor/FunctionInfoTab";
import { FunctionCodeTab } from "./function-editor/FunctionCodeTab";
import { FunctionMetadataTab } from "./function-editor/FunctionMetadataTab";

interface FunctionEditorProps {
  func?: ScriptFunction;
  onSave?: (func: ScriptFunction) => void;
  onCancel: () => void;
  readOnly?: boolean;
}

export const FunctionEditor: React.FC<FunctionEditorProps> = ({
  func,
  onSave,
  onCancel,
  readOnly = false,
}) => {
  const isViewOnly = readOnly || Boolean(func?.isBuiltin);
  const [editorTab, setEditorTab] = useState<
    "info" | "script" | "metadata" | "json"
  >("info");

  // Tab 1: Info & Input
  const [name, setName] = useState(func?.name || "");
  const [description, setDescription] = useState(func?.description || "");
  const [paramDefs, setParamDefs] = useState<ScriptFunctionParamDef[]>(() => {
    if (func?.paramDefs && func.paramDefs.length > 0) {
      return func.paramDefs;
    }
    if (func?.params && func.params.length > 0) {
      return func.params.map((p) => ({ name: p, description: "" }));
    }
    return [];
  });

  // Tab 3: Metadata
  const [version, setVersion] = useState(func?.version || "1.0.0");
  const [author, setAuthor] = useState(func?.author || "");
  const [sampleInput, setSampleInput] = useState(func?.sampleInput || "");
  const [sampleOutput, setSampleOutput] = useState(func?.sampleOutput || "");

  // Test Run State in Metadata Tab
  const [isRunningTest, setIsRunningTest] = useState(false);
  const [testError, setTestError] = useState<string | null>(null);
  const [lastExecutedSuccess, setLastExecutedSuccess] = useState(
    Boolean(func?.sampleOutput),
  );

  // Tab 4: JSON Mode State
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [isCopiedJson, setIsCopiedJson] = useState(false);
  const [isAppliedJson, setIsAppliedJson] = useState(false);
  const [isWordWrap, setIsWordWrap] = useState(false);

  // Variable Menu in Script Code Tab
  const [isVarMenuOpen, setIsVarMenuOpen] = useState(false);

  const themeMode = useSettingsStore((state) => state.settings.theme);
  const saveFunction = useScriptStore((state) => state.saveFunction);
  const defaultCode = `// Function body: write logic returning the processed result
// e.g.: return text.trim().toLowerCase();
return '';
`;

  const { containerRef: editorContainerRef, viewRef: editorViewRef } =
    useEmbeddedCodeMirror({
      initialDoc: func?.code || defaultCode,
      languageExtension: javascript(),
      themeMode,
      readOnly: isViewOnly,
    });

  const {
    containerRef: jsonContainerRef,
    viewRef: jsonViewRef,
    setWordWrap: setJsonWordWrap,
  } = useEmbeddedCodeMirror({
    initialDoc: "{}",
    languageExtension: json(),
    themeMode,
    readOnly: isViewOnly,
  });

  // Toggle Word Wrap for JSON editor
  const handleToggleWordWrap = () => {
    const nextWrap = !isWordWrap;
    setIsWordWrap(nextWrap);
    setJsonWordWrap(nextWrap);
  };

  // Parameter Management
  const handleAddParam = () => {
    const newName = `param_${paramDefs.length + 1}`;
    setParamDefs([...paramDefs, { name: newName, description: "" }]);
  };

  const handleUpdateParam = (
    index: number,
    updates: Partial<ScriptFunctionParamDef>,
  ) => {
    const next = [...paramDefs];
    next[index] = { ...next[index], ...updates };
    setParamDefs(next);
  };

  const handleRemoveParam = (index: number) => {
    setParamDefs(paramDefs.filter((_, i) => i !== index));
  };

  // Insert Variable into Code Editor
  const handleInsertVariable = (varName: string) => {
    if (!editorViewRef.current) return;
    const view = editorViewRef.current;
    const { from, to } = view.state.selection.main;
    view.dispatch({
      changes: { from, to, insert: varName },
      selection: { anchor: from + varName.length },
    });
    view.focus();
    setIsVarMenuOpen(false);
  };

  // Generate Template for Sample Input
  const handleGenerateTemplate = () => {
    const snippet = FunctionService.generateSampleInputTemplate(
      name,
      paramDefs,
    );
    setSampleInput(snippet);
    setLastExecutedSuccess(false);
    setTestError(null);
  };

  // Test Run Function with Sample Input
  const handleRunTest = async () => {
    setTestError(null);
    setIsRunningTest(true);

    const fnName = name.trim() || "func";
    const code = editorViewRef.current
      ? editorViewRef.current.state.doc.toString()
      : func?.code || defaultCode;

    try {
      const res = await FunctionService.executeTestRun(
        fnName,
        code,
        paramDefs,
        sampleInput,
      );

      if (res.success) {
        setSampleOutput(res.output);
        setLastExecutedSuccess(true);

        // Lock-in sample input & output immediately into function metadata
        if (func?.id) {
          const cleanParams = FunctionService.sanitizeParamDefs(paramDefs);
          const updatedFunc: ScriptFunction = {
            ...func,
            name: name.trim() || func.name,
            description: description.trim() || func.description,
            params: cleanParams.map((p) => p.name),
            paramDefs: cleanParams,
            sampleInput: sampleInput.trim(),
            sampleOutput: res.output,
            code,
            updatedAt: Date.now(),
          };

          // Persist directly to store & IndexedDB
          await saveFunction(updatedFunc);
        }
      } else {
        setTestError(res.error || "Execution failed");
        setSampleOutput("");
        setLastExecutedSuccess(false);
      }
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      setTestError(errMsg);
      setSampleOutput("");
      setLastExecutedSuccess(false);
    } finally {
      setIsRunningTest(false);
    }
  };

  // Helper to generate raw JSON data without sampleOutput
  const generateRawJsonString = () => {
    const code = editorViewRef.current
      ? editorViewRef.current.state.doc.toString()
      : func?.code || defaultCode;

    return FunctionService.toRawJsonString({
      name,
      description,
      version,
      author,
      paramDefs,
      sampleInput,
      code,
    });
  };

  // Sync state to JSON CodeMirror whenever switching to JSON tab
  const handleSwitchTab = (tab: "info" | "script" | "metadata" | "json") => {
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
      const parsed = FunctionService.parseRawJson(jsonText);

      // Update basic fields
      setName(parsed.name);
      setDescription(parsed.description);
      setVersion(parsed.version);
      setAuthor(parsed.author);
      setParamDefs(parsed.paramDefs);

      // Update Code in Script Code editor
      const newCode = parsed.code || defaultCode;
      if (editorViewRef.current) {
        editorViewRef.current.dispatch({
          changes: {
            from: 0,
            to: editorViewRef.current.state.doc.length,
            insert: newCode,
          },
        });
      }

      // Update Sample Input
      setSampleInput(parsed.sampleInput);

      // Trigger automatic Test Run if sampleInput is present
      if (parsed.sampleInput.trim().length > 0) {
        setIsRunningTest(true);
        setTestError(null);

        try {
          const res = await FunctionService.executeTestRun(
            parsed.name,
            newCode,
            parsed.paramDefs,
            parsed.sampleInput,
          );

          if (res.success) {
            setSampleOutput(res.output);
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
    if (isViewOnly) {
      onCancel();
      return;
    }

    if (!name.trim()) {
      await dialog.alert({
        title: "Validation Error",
        message: "Please enter a function name",
        variant: "warning",
      });
      return;
    }

    const cleanParams = FunctionService.sanitizeParamDefs(paramDefs);
    const paramNames = cleanParams.map((p) => p.name);

    const code = editorViewRef.current
      ? editorViewRef.current.state.doc.toString()
      : defaultCode;

    const functionData: ScriptFunction = {
      id:
        func?.id ||
        `fn_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name: name.trim(),
      description: description.trim(),
      params: paramNames,
      paramDefs: cleanParams,
      version: version.trim() || undefined,
      author: author.trim() || undefined,
      sampleInput: lastExecutedSuccess
        ? sampleInput.trim() || undefined
        : undefined,
      sampleOutput: lastExecutedSuccess ? sampleOutput || undefined : undefined,
      code,
      isBuiltin: func?.isBuiltin || false,
      createdAt: func?.createdAt || Date.now(),
      updatedAt: Date.now(),
    };

    onSave?.(functionData);
  };

  return (
    <form
      onSubmit={handleSubmit}
      style={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        gap: "12px",
        color: "var(--text-main)",
      }}
    >
      {/* Tab Navigation */}
      <div
        style={{
          display: "flex",
          gap: "8px",
          borderBottom: "1px solid var(--border-color)",
          paddingBottom: "8px",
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
      <FunctionInfoTab
        isActive={editorTab === "info"}
        isViewOnly={isViewOnly}
        name={name}
        description={description}
        paramDefs={paramDefs}
        onChangeName={setName}
        onChangeDescription={setDescription}
        onAddParam={handleAddParam}
        onUpdateParam={handleUpdateParam}
        onRemoveParam={handleRemoveParam}
      />

      {/* Tab 2: Script Code */}
      <FunctionCodeTab
        isActive={editorTab === "script"}
        isViewOnly={isViewOnly}
        editorContainerRef={editorContainerRef}
        paramDefs={paramDefs}
        isVarMenuOpen={isVarMenuOpen}
        onToggleVarMenu={() => setIsVarMenuOpen(!isVarMenuOpen)}
        onInsertVariable={handleInsertVariable}
      />

      {/* Tab 3: Metadata & Live Testing */}
      <FunctionMetadataTab
        isActive={editorTab === "metadata"}
        isViewOnly={isViewOnly}
        version={version}
        author={author}
        sampleInput={sampleInput}
        sampleOutput={sampleOutput}
        isRunningTest={isRunningTest}
        isVerified={lastExecutedSuccess && Boolean(sampleOutput)}
        testError={testError}
        onChangeVersion={setVersion}
        onChangeAuthor={setAuthor}
        onChangeSampleInput={(val) => {
          setSampleInput(val);
          setLastExecutedSuccess(false);
        }}
        onGenerateTemplate={handleGenerateTemplate}
        onRunTest={handleRunTest}
      />

      {/* Tab 4: JSON Mode - via JsonModeEditor */}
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
          title="Raw Function Definition (JSON)"
          subtitle="Edit raw JSON and click 'Apply' to sync back with form and auto-verify."
          readOnly={isViewOnly}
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

      {/* Footer Buttons */}
      <div
        style={{
          display: "flex",
          justifyContent: "flex-end",
          gap: "8px",
          paddingTop: "8px",
          borderTop: "1px solid var(--border-color)",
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
          {isViewOnly ? "Close" : "Cancel"}
        </button>
        {!isViewOnly && (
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
            Save Function
          </button>
        )}
      </div>
    </form>
  );
};
