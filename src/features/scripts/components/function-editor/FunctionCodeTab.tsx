import React from "react";
import type { ScriptFunctionParamDef } from "../../types/script.types";

interface FunctionCodeTabProps {
  isActive: boolean;
  isViewOnly: boolean;
  editorContainerRef: React.RefObject<HTMLDivElement | null>;
  paramDefs: ScriptFunctionParamDef[];
  isVarMenuOpen: boolean;
  onToggleVarMenu: () => void;
  onInsertVariable: (varName: string) => void;
}

export const FunctionCodeTab: React.FC<FunctionCodeTabProps> = ({
  isActive,
  isViewOnly,
  editorContainerRef,
  paramDefs,
  isVarMenuOpen,
  onToggleVarMenu,
  onInsertVariable,
}) => (
  <div
    style={{
      display: isActive ? "flex" : "none",
      flexDirection: "column",
      gap: "8px",
      flex: 1,
      overflow: "hidden",
    }}
  >
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
      }}
    >
      <label style={{ fontSize: "11px", color: "var(--text-muted)" }}>
        Function Body (Async/Sync): <code>return &lt;result&gt;;</code>
      </label>

      <div style={{ position: "relative" }}>
        <button
          type="button"
          disabled={isViewOnly}
          onClick={onToggleVarMenu}
          style={{
            padding: "3px 10px",
            fontSize: "11px",
            cursor: isViewOnly ? "default" : "pointer",
            backgroundColor: "var(--bg-surface)",
            border: "1px solid var(--border-color)",
            color: "var(--accent-blue)",
            fontWeight: 600,
            borderRadius: "4px",
            display: "flex",
            alignItems: "center",
            gap: "4px",
            opacity: isViewOnly ? 0.5 : 1,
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
              width: "200px",
              maxHeight: "180px",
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
              Parameters
            </div>
            {paramDefs.length === 0 ? (
              <div
                style={{
                  padding: "8px",
                  fontSize: "11px",
                  color: "var(--text-muted)",
                  textAlign: "center",
                }}
              >
                No parameters defined
              </div>
            ) : (
              paramDefs.map((p, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onInsertVariable(p.name)}
                  style={{
                    width: "100%",
                    textAlign: "left",
                    padding: "5px 8px",
                    fontSize: "11px",
                    fontFamily: "var(--font-mono, monospace)",
                    backgroundColor: "transparent",
                    border: "none",
                    color: "var(--text-main)",
                    borderRadius: "4px",
                    cursor: "pointer",
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = "var(--bg-editor)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = "transparent";
                  }}
                >
                  {p.name}
                </button>
              ))
            )}
          </div>
        )}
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
