import React from "react";
import { Code2, Eye, Plus, Trash2 } from "lucide-react";
import type {
  ScriptEmbeddedFunction,
  ScriptFunction,
  ScriptMetadata,
} from "../../types/script.types";
import { ScriptService } from "../../services/scriptService";

interface ScriptFunctionsTabProps {
  isActive: boolean;
  embeddedFunctions: ScriptEmbeddedFunction[];
  usedFunctions: ScriptEmbeddedFunction[];
  allStandaloneFunctions: ScriptFunction[];
  allWorkspaceScripts: ScriptMetadata[];
  onSwitchToScriptTab: () => void;
  onPreviewFunction: (fn: ScriptEmbeddedFunction) => void;
  onRemoveFunction: (fnName: string) => void;
}

export const ScriptFunctionsTab: React.FC<ScriptFunctionsTabProps> = ({
  isActive,
  embeddedFunctions,
  usedFunctions,
  allStandaloneFunctions,
  allWorkspaceScripts,
  onSwitchToScriptTab,
  onPreviewFunction,
  onRemoveFunction,
}) => (
  <div
    style={{
      display: isActive ? "flex" : "none",
      flexDirection: "column",
      gap: "12px",
      flex: 1,
      overflowY: "auto",
      paddingRight: "4px",
    }}
  >
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
      }}
    >
      <div>
        <div
          style={{
            fontSize: "13px",
            fontWeight: 600,
            color: "var(--text-main)",
          }}
        >
          Embedded Helper Functions ({embeddedFunctions.length})
        </div>
        <div style={{ fontSize: "11px", color: "var(--text-muted)" }}>
          Helper functions bundled into this script and available under{" "}
          <code>context.functions.&lt;name&gt;</code>.
        </div>
      </div>

      <button
        type="button"
        onClick={onSwitchToScriptTab}
        style={{
          padding: "4px 10px",
          fontSize: "11px",
          fontWeight: 500,
          backgroundColor: "var(--bg-editor)",
          border: "1px solid var(--border-color)",
          color: "var(--accent)",
          borderRadius: "4px",
          cursor: "pointer",
          display: "flex",
          alignItems: "center",
          gap: "4px",
        }}
      >
        <Plus className="w-3.5 h-3.5" />
        <span>Add via Script Code</span>
      </button>
    </div>

    {embeddedFunctions.length === 0 ? (
      <div
        style={{
          textAlign: "center",
          color: "var(--text-muted)",
          fontSize: "12px",
          padding: "36px 16px",
          border: "1px dashed var(--border-color)",
          borderRadius: "6px",
        }}
      >
        No helper functions imported yet. In the &quot;Script Code&quot; tab,
        click &quot;+ Call Helper Function&quot; to pick and insert helper
        functions!
      </div>
    ) : (
      <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
        {embeddedFunctions.map((fn) => {
          const isUsed = usedFunctions.some((u) => u.name === fn.name);
          const isOrphaned = ScriptService.isOrphanedFunction(
            fn,
            allStandaloneFunctions,
            allWorkspaceScripts,
          );

          return (
            <div
              key={fn.name}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "10px 12px",
                backgroundColor: "var(--bg-editor)",
                border: `1px solid ${isOrphaned ? "var(--status-danger-border)" : "var(--border-subtle)"}`,
                borderRadius: "6px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "4px",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                  }}
                >
                  <Code2
                    className={`w-4 h-4 shrink-0 ${isOrphaned ? "text-[var(--status-danger-text)]" : "text-[var(--accent)]"}`}
                  />
                  <span
                    style={{
                      fontSize: "13px",
                      fontWeight: 600,
                      color: isOrphaned
                        ? "var(--status-danger-text)"
                        : "var(--accent)",
                      fontFamily: "var(--font-mono, monospace)",
                    }}
                  >
                    {fn.name}
                  </span>
                  {fn.params && fn.params.length > 0 && (
                    <span
                      style={{
                        fontSize: "11px",
                        color: "var(--text-muted)",
                        fontFamily: "var(--font-mono, monospace)",
                      }}
                    >
                      ({fn.params.join(", ")})
                    </span>
                  )}

                  {isOrphaned ? (
                    <span
                      style={{
                        fontSize: "10px",
                        fontWeight: 600,
                        padding: "1px 6px",
                        borderRadius: "4px",
                        backgroundColor: "var(--status-danger-bg)",
                        color: "var(--status-danger-text)",
                        border: "1px solid var(--status-danger-border)",
                      }}
                      title="Function definition not found in script or local storage"
                    >
                      Orphaned
                    </span>
                  ) : (
                    <span
                      style={{
                        fontSize: "10px",
                        padding: "1px 6px",
                        borderRadius: "4px",
                        backgroundColor:
                          fn.source === "builtin"
                            ? "var(--status-success-bg)"
                            : fn.source === "script"
                              ? "var(--bg-surface-elevated)"
                              : "var(--status-info-bg)",
                        color:
                          fn.source === "builtin"
                            ? "var(--accent)"
                            : fn.source === "script"
                              ? "var(--accent-purple)"
                              : "var(--accent-blue)",
                      }}
                    >
                      {fn.source === "builtin"
                        ? "Built-in"
                        : fn.source === "script"
                          ? fn.sourceScriptName
                            ? `Script: ${fn.sourceScriptName}`
                            : "Script"
                          : "Custom"}
                    </span>
                  )}
                </div>

                {fn.description && (
                  <div
                    style={{
                      fontSize: "11px",
                      color: "var(--text-muted)",
                      paddingLeft: "24px",
                    }}
                  >
                    {fn.description}
                  </div>
                )}
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                {!isOrphaned && (
                  <button
                    type="button"
                    onClick={() => {
                      const resolved = ScriptService.resolveEmbeddedFunction(
                        fn,
                        allStandaloneFunctions,
                        allWorkspaceScripts,
                      );
                      onPreviewFunction(resolved);
                    }}
                    style={{
                      background: "none",
                      border: "none",
                      color: "var(--text-muted)",
                      cursor: "pointer",
                      padding: "6px",
                      borderRadius: "4px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                    title="View function details and copy JSON"
                  >
                    <Eye className="w-4 h-4" />
                  </button>
                )}

                {(!isUsed || isOrphaned) && (
                  <button
                    type="button"
                    onClick={() => onRemoveFunction(fn.name)}
                    style={{
                      background: "none",
                      border: "none",
                      color: "var(--accent-red)",
                      cursor: "pointer",
                      padding: "6px",
                      borderRadius: "4px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                    title={
                      isOrphaned
                        ? "Remove orphaned function from script"
                        : "Remove unused function from script"
                    }
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    )}
  </div>
);
