import React from "react";
import type { ScriptFunctionParamDef } from "../../types/script.types";

interface FunctionInfoTabProps {
  isActive: boolean;
  isViewOnly: boolean;
  name: string;
  description: string;
  paramDefs: ScriptFunctionParamDef[];
  onChangeName: (value: string) => void;
  onChangeDescription: (value: string) => void;
  onAddParam: () => void;
  onUpdateParam: (
    index: number,
    patch: Partial<ScriptFunctionParamDef>,
  ) => void;
  onRemoveParam: (index: number) => void;
}

export const FunctionInfoTab: React.FC<FunctionInfoTabProps> = ({
  isActive,
  isViewOnly,
  name,
  description,
  paramDefs,
  onChangeName,
  onChangeDescription,
  onAddParam,
  onUpdateParam,
  onRemoveParam,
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
    <div>
      <label
        style={{
          display: "block",
          fontSize: "11px",
          color: "var(--text-muted)",
          marginBottom: "4px",
        }}
      >
        Function Name *
      </label>
      <input
        type="text"
        required
        disabled={isViewOnly}
        value={name}
        onChange={(e) => onChangeName(e.target.value)}
        style={{
          width: "100%",
          padding: "7px 10px",
          backgroundColor: "var(--bg-editor)",
          border: "1px solid var(--border-color)",
          color: "var(--text-main)",
          borderRadius: "4px",
          fontSize: "13px",
        }}
        placeholder="e.g. reverseString, formatSlug"
      />
    </div>

    <div>
      <label
        style={{
          display: "block",
          fontSize: "11px",
          color: "var(--text-muted)",
          marginBottom: "4px",
        }}
      >
        Description
      </label>
      <textarea
        rows={2}
        disabled={isViewOnly}
        value={description}
        onChange={(e) => onChangeDescription(e.target.value)}
        style={{
          width: "100%",
          padding: "6px 10px",
          backgroundColor: "var(--bg-editor)",
          border: "1px solid var(--border-color)",
          color: "var(--text-main)",
          borderRadius: "4px",
          fontSize: "12px",
          resize: "vertical",
        }}
        placeholder="Brief summary of function behavior"
      />
    </div>

    <div
      style={{
        border: "1px solid var(--border-color)",
        borderRadius: "6px",
        padding: "12px",
        backgroundColor: "var(--bg-surface)",
        display: "flex",
        flexDirection: "column",
        gap: "8px",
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
              fontSize: "12px",
              fontWeight: 600,
              color: "var(--text-main)",
            }}
          >
            Input Parameters ({paramDefs.length})
          </div>
          <div style={{ fontSize: "10px", color: "var(--text-muted)" }}>
            Define parameter names and descriptions for this helper function.
          </div>
        </div>

        {!isViewOnly && (
          <button
            type="button"
            onClick={onAddParam}
            style={{
              padding: "3px 8px",
              fontSize: "11px",
              fontWeight: 600,
              backgroundColor: "var(--accent)",
              border: "none",
              color: "var(--text-on-accent)",
              borderRadius: "4px",
              cursor: "pointer",
            }}
          >
            + Add Parameter
          </button>
        )}
      </div>

      {paramDefs.length === 0 ? (
        <div
          style={{
            textAlign: "center",
            color: "var(--text-muted)",
            fontSize: "11px",
            padding: "16px 0",
          }}
        >
          No parameters configured. Click &quot;+ Add Parameter&quot; to define
          arguments (e.g. str, delimiter).
        </div>
      ) : (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "8px",
            maxHeight: "220px",
            overflowY: "auto",
          }}
        >
          {paramDefs.map((param, idx) => (
            <div
              key={idx}
              style={{
                display: "grid",
                gridTemplateColumns: "1.2fr 2fr auto",
                gap: "8px",
                alignItems: "center",
                padding: "8px",
                backgroundColor: "var(--bg-editor)",
                borderRadius: "4px",
                border: "1px solid var(--border-subtle)",
              }}
            >
              <input
                type="text"
                disabled={isViewOnly}
                placeholder="Parameter name"
                value={param.name}
                onChange={(e) => onUpdateParam(idx, { name: e.target.value })}
                style={{
                  padding: "5px 8px",
                  fontSize: "12px",
                  fontFamily: "var(--font-mono, monospace)",
                  backgroundColor: "var(--bg-surface)",
                  border: "1px solid var(--border-color)",
                  color: "var(--text-main)",
                  borderRadius: "3px",
                }}
              />
              <input
                type="text"
                disabled={isViewOnly}
                placeholder="Description (e.g. Input string to format)"
                value={param.description || ""}
                onChange={(e) =>
                  onUpdateParam(idx, { description: e.target.value })
                }
                style={{
                  padding: "5px 8px",
                  fontSize: "12px",
                  backgroundColor: "var(--bg-surface)",
                  border: "1px solid var(--border-color)",
                  color: "var(--text-main)",
                  borderRadius: "3px",
                }}
              />
              {!isViewOnly && (
                <button
                  type="button"
                  onClick={() => onRemoveParam(idx)}
                  style={{
                    background: "none",
                    border: "none",
                    color: "var(--accent-red)",
                    cursor: "pointer",
                    fontSize: "14px",
                    padding: "4px",
                  }}
                  title="Remove Parameter"
                >
                  ✕
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  </div>
);
