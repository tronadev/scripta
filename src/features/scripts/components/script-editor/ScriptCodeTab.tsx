import React from "react";
import { Search } from "lucide-react";
import type {
  ScriptEmbeddedFunction,
  ScriptFunctionParamDef,
  ScriptInputDef,
  ScriptMetadata,
} from "../../types/script.types";

export interface CandidateHelperFunction {
  id: string;
  name: string;
  description: string;
  params: string[];
  paramDefs?: ScriptFunctionParamDef[];
  code: string;
  source: "builtin" | "custom" | "script";
  sourceScriptId?: string;
  sourceScriptName?: string;
}

interface ScriptCodeTabProps {
  isActive: boolean;
  editorContainerRef: React.RefObject<HTMLDivElement | null>;
  inputs: ScriptInputDef[];
  embeddedFunctions: ScriptEmbeddedFunction[];
  allWorkspaceScripts: ScriptMetadata[];
  currentScriptId?: string;
  filteredCandidateFunctions: CandidateHelperFunction[];
  isVarMenuOpen: boolean;
  isImportMenuOpen: boolean;
  fnSearchQuery: string;
  fnSourceFilter: string;
  onToggleVarMenu: () => void;
  onToggleImportMenu: () => void;
  onChangeFnSearchQuery: (value: string) => void;
  onChangeFnSourceFilter: (value: string) => void;
  onInsertInputVariable: (inputName: string) => void;
  onInsertFunctionCode: (fn: CandidateHelperFunction) => void;
}

export const ScriptCodeTab: React.FC<ScriptCodeTabProps> = ({
  isActive,
  editorContainerRef,
  inputs,
  embeddedFunctions,
  allWorkspaceScripts,
  currentScriptId,
  filteredCandidateFunctions,
  isVarMenuOpen,
  isImportMenuOpen,
  fnSearchQuery,
  fnSourceFilter,
  onToggleVarMenu,
  onToggleImportMenu,
  onChangeFnSearchQuery,
  onChangeFnSourceFilter,
  onInsertInputVariable,
  onInsertFunctionCode,
}) => (
  <div
    style={{
      display: isActive ? "flex" : "none",
      flexDirection: "column",
      flex: 1,
      minHeight: 0,
    }}
  >
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: "6px",
        position: "relative",
      }}
    >
      <label style={{ fontSize: "11px", color: "var(--text-muted)" }}>
        JavaScript Entrypoint:{" "}
        <code>async function run(inputs, context) &#123; ... &#125;</code>
      </label>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "8px",
          position: "relative",
        }}
      >
        <div style={{ position: "relative" }}>
          <button
            type="button"
            onClick={onToggleVarMenu}
            style={{
              padding: "3px 10px",
              fontSize: "11px",
              cursor: "pointer",
              backgroundColor: "var(--bg-surface)",
              border: "1px solid var(--border-color)",
              color: "var(--accent-blue)",
              fontWeight: 600,
              borderRadius: "4px",
              display: "flex",
              alignItems: "center",
              gap: "4px",
            }}
          >
            <span>+ Insert Variable</span>
            <span style={{ fontSize: "9px" }}>▼</span>
          </button>

          {isVarMenuOpen && (
            <div
              style={{
                position: "absolute",
                top: "100%",
                right: 0,
                marginTop: "4px",
                width: "220px",
                maxHeight: "200px",
                overflowY: "auto",
                backgroundColor: "var(--bg-surface)",
                border: "1px solid var(--border-color)",
                borderRadius: "6px",
                boxShadow: "0 8px 24px rgba(0, 0, 0, 0.4)",
                zIndex: 200,
                padding: "4px",
              }}
            >
              <div
                style={{
                  padding: "4px 8px",
                  fontSize: "10px",
                  fontWeight: 600,
                  color: "var(--text-muted)",
                  textTransform: "uppercase",
                }}
              >
                Inputs Variables
              </div>
              {inputs.length === 0 ? (
                <div
                  style={{
                    padding: "8px",
                    fontSize: "11px",
                    color: "var(--text-muted)",
                    textAlign: "center",
                  }}
                >
                  No input variables defined yet.
                </div>
              ) : (
                inputs.map((inp) => (
                  <button
                    key={inp.name}
                    type="button"
                    onClick={() => onInsertInputVariable(inp.name)}
                    style={{
                      width: "100%",
                      textAlign: "left",
                      padding: "5px 8px",
                      fontSize: "11px",
                      backgroundColor: "transparent",
                      border: "none",
                      color: "var(--text-main)",
                      borderRadius: "4px",
                      cursor: "pointer",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.backgroundColor =
                        "var(--bg-editor)";
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.backgroundColor = "transparent";
                    }}
                  >
                    <span
                      style={{
                        fontWeight: 600,
                        color: "var(--accent-blue)",
                      }}
                    >
                      inputs.{inp.name}
                    </span>
                    <span
                      style={{
                        fontSize: "10px",
                        color: "var(--text-muted)",
                      }}
                    >
                      {inp.type}
                    </span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>

        <div style={{ position: "relative" }}>
          <button
            type="button"
            onClick={onToggleImportMenu}
            style={{
              padding: "3px 10px",
              fontSize: "11px",
              cursor: "pointer",
              backgroundColor: "var(--bg-surface)",
              border: "1px solid var(--border-color)",
              color: "var(--accent)",
              fontWeight: 600,
              borderRadius: "4px",
              display: "flex",
              alignItems: "center",
              gap: "4px",
            }}
          >
            <span>+ Call Helper Function</span>
            <span style={{ fontSize: "9px" }}>▼</span>
          </button>

          {isImportMenuOpen && (
            <div
              style={{
                position: "absolute",
                top: "100%",
                right: 0,
                marginTop: "4px",
                width: "320px",
                maxHeight: "340px",
                display: "flex",
                flexDirection: "column",
                backgroundColor: "var(--bg-surface)",
                border: "1px solid var(--border-color)",
                borderRadius: "6px",
                boxShadow: "0 8px 24px rgba(0, 0, 0, 0.4)",
                zIndex: 200,
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  padding: "8px",
                  borderBottom: "1px solid var(--border-subtle)",
                  backgroundColor: "var(--bg-toolbar)",
                  display: "flex",
                  flexDirection: "column",
                  gap: "6px",
                }}
              >
                <div style={{ position: "relative" }}>
                  <Search
                    style={{
                      position: "absolute",
                      left: "8px",
                      top: "50%",
                      transform: "translateY(-50%)",
                      width: "12px",
                      height: "12px",
                      color: "var(--text-muted)",
                    }}
                  />
                  <input
                    type="text"
                    autoFocus
                    placeholder="Search function or description..."
                    value={fnSearchQuery}
                    onChange={(e) => onChangeFnSearchQuery(e.target.value)}
                    style={{
                      width: "100%",
                      padding: "4px 8px 4px 26px",
                      fontSize: "11px",
                      backgroundColor: "var(--bg-surface)",
                      border: "1px solid var(--border-color)",
                      color: "var(--text-main)",
                      borderRadius: "4px",
                      outline: "none",
                    }}
                  />
                </div>

                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "6px",
                  }}
                >
                  <span
                    style={{ fontSize: "10px", color: "var(--text-muted)" }}
                  >
                    Source:
                  </span>
                  <select
                    value={fnSourceFilter}
                    onChange={(e) => onChangeFnSourceFilter(e.target.value)}
                    style={{
                      flex: 1,
                      fontSize: "10px",
                      padding: "2px 4px",
                      backgroundColor: "var(--bg-surface)",
                      border: "1px solid var(--border-color)",
                      color: "var(--text-main)",
                      borderRadius: "3px",
                      cursor: "pointer",
                    }}
                  >
                    <option value="all">All Sources</option>
                    <option value="builtin">Built-in</option>
                    <option value="custom">Custom</option>
                    {allWorkspaceScripts
                      .filter(
                        (s) =>
                          s.id !== currentScriptId &&
                          s.functions &&
                          s.functions.length > 0,
                      )
                      .map((sc) => (
                        <option key={sc.id} value={`script:${sc.id}`}>
                          Script: {sc.name}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div style={{ flex: 1, overflowY: "auto", padding: "4px" }}>
                {filteredCandidateFunctions.length === 0 ? (
                  <div
                    style={{
                      padding: "16px",
                      textAlign: "center",
                      fontSize: "11px",
                      color: "var(--text-muted)",
                    }}
                  >
                    No matching functions found.
                  </div>
                ) : (
                  filteredCandidateFunctions.map((fn) => {
                    const isAlreadyEmbedded = embeddedFunctions.some(
                      (e) => e.name === fn.name,
                    );

                    return (
                      <button
                        key={fn.id}
                        type="button"
                        onClick={() => onInsertFunctionCode(fn)}
                        style={{
                          width: "100%",
                          textAlign: "left",
                          padding: "6px 8px",
                          fontSize: "11px",
                          backgroundColor: "transparent",
                          border: "none",
                          color: "var(--text-main)",
                          borderRadius: "4px",
                          cursor: "pointer",
                          display: "flex",
                          flexDirection: "column",
                          gap: "2px",
                          marginBottom: "2px",
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.backgroundColor =
                            "var(--bg-editor)";
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.backgroundColor = "transparent";
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                          }}
                        >
                          <span
                            style={{
                              fontWeight: 600,
                              color: "var(--accent)",
                              fontFamily: "var(--font-mono, monospace)",
                            }}
                          >
                            {fn.name}
                          </span>
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: "4px",
                            }}
                          >
                            <span
                              style={{
                                fontSize: "9px",
                                padding: "1px 4px",
                                borderRadius: "3px",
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
                            {isAlreadyEmbedded && (
                              <span
                                style={{
                                  fontSize: "9px",
                                  color: "var(--text-muted)",
                                }}
                              >
                                (Added)
                              </span>
                            )}
                          </div>
                        </div>
                        <span
                          style={{
                            fontSize: "10px",
                            color: "var(--text-muted)",
                            fontFamily: "var(--font-mono, monospace)",
                          }}
                        >
                          ({fn.params.join(", ")})
                        </span>
                        {fn.description && (
                          <span
                            style={{
                              fontSize: "10px",
                              color: "var(--text-muted)",
                              whiteSpace: "nowrap",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                            }}
                          >
                            {fn.description}
                          </span>
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>

    <div
      ref={editorContainerRef}
      style={{
        flex: 1,
        border: "1px solid var(--border-color)",
        borderRadius: "4px",
        overflow: "hidden",
      }}
    />
  </div>
);
