import React from "react";
import type {
  ScriptInputDef,
  ScriptInputType,
  ScriptTarget,
} from "../../types/script.types";

interface ScriptInfoTabProps {
  isActive: boolean;
  name: string;
  target: ScriptTarget;
  description: string;
  inputs: ScriptInputDef[];
  rawDropdownOptions: Record<number, string>;
  onChangeName: (value: string) => void;
  onChangeTarget: (value: ScriptTarget) => void;
  onChangeDescription: (value: string) => void;
  onAddInput: () => void;
  onUpdateInput: (index: number, patch: Partial<ScriptInputDef>) => void;
  onRemoveInput: (index: number) => void;
  onChangeRawDropdownOption: (index: number, text: string) => void;
}

export const ScriptInfoTab: React.FC<ScriptInfoTabProps> = ({
  isActive,
  name,
  target,
  description,
  inputs,
  rawDropdownOptions,
  onChangeName,
  onChangeTarget,
  onChangeDescription,
  onAddInput,
  onUpdateInput,
  onRemoveInput,
  onChangeRawDropdownOption,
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
        display: "grid",
        gridTemplateColumns: "2.5fr 1.2fr",
        gap: "10px",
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
          Script Name *
        </label>
        <input
          type="text"
          required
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
          placeholder="e.g. Markdown Table Generator"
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
          Target Data *
        </label>
        <select
          value={target}
          onChange={(e) => onChangeTarget(e.target.value as ScriptTarget)}
          style={{
            width: "100%",
            padding: "7px 10px",
            backgroundColor: "var(--bg-editor)",
            border: "1px solid var(--border-color)",
            color: "var(--text-main)",
            borderRadius: "4px",
            fontSize: "12px",
            cursor: "pointer",
          }}
        >
          <option value="tab">Tab Content (All)</option>
          <option value="selection">Selected Text Only</option>
        </select>
      </div>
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
        placeholder="What does this script accomplish?"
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
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <div>
          <span style={{ fontSize: "12px", fontWeight: 600 }}>
            Input Parameters ({inputs.length})
          </span>
          <p
            style={{
              margin: "2px 0 0",
              fontSize: "11px",
              color: "var(--text-muted)",
            }}
          >
            Configure the variables shown in the Run dialog when executing this
            script.
          </p>
        </div>
        <button
          type="button"
          onClick={onAddInput}
          style={{
            fontSize: "11px",
            padding: "4px 10px",
            cursor: "pointer",
            backgroundColor: "var(--accent)",
            border: "none",
            color: "var(--text-on-accent)",
            fontWeight: 600,
            borderRadius: "4px",
          }}
        >
          + Add Input
        </button>
      </div>

      {inputs.length === 0 ? (
        <div
          style={{
            fontSize: "11px",
            color: "var(--text-muted)",
            textAlign: "center",
            padding: "16px 0",
          }}
        >
          No custom inputs defined. The script can access open tabs via{" "}
          <code>context.targetText</code>, <code>context.currentTab</code>, or{" "}
          <code>context.getAllTabs()</code>.
        </div>
      ) : (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "8px",
            maxHeight: "250px",
            overflowY: "auto",
          }}
        >
          {inputs.map((inp, idx) => (
            <div
              key={idx}
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "6px",
                padding: "8px",
                backgroundColor: "var(--bg-editor)",
                borderRadius: "4px",
                border: "1px solid var(--border-subtle)",
              }}
            >
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1.2fr 1.5fr 1fr auto",
                  gap: "6px",
                  alignItems: "center",
                }}
              >
                <input
                  type="text"
                  placeholder="Variable name"
                  value={inp.name}
                  onChange={(e) => onUpdateInput(idx, { name: e.target.value })}
                  style={{
                    padding: "4px 8px",
                    fontSize: "11px",
                    backgroundColor: "var(--bg-surface)",
                    border: "1px solid var(--border-color)",
                    color: "var(--text-main)",
                    borderRadius: "3px",
                  }}
                />
                <input
                  type="text"
                  placeholder="Display label"
                  value={inp.label}
                  onChange={(e) =>
                    onUpdateInput(idx, { label: e.target.value })
                  }
                  style={{
                    padding: "4px 8px",
                    fontSize: "11px",
                    backgroundColor: "var(--bg-surface)",
                    border: "1px solid var(--border-color)",
                    color: "var(--text-main)",
                    borderRadius: "3px",
                  }}
                />
                <select
                  value={inp.type}
                  onChange={(e) =>
                    onUpdateInput(idx, {
                      type: e.target.value as ScriptInputType,
                    })
                  }
                  style={{
                    padding: "4px 6px",
                    fontSize: "11px",
                    backgroundColor: "var(--bg-surface)",
                    border: "1px solid var(--border-color)",
                    color: "var(--text-main)",
                    borderRadius: "3px",
                  }}
                >
                  <option value="string">String</option>
                  <option value="tab">Tab Content</option>
                  <option value="dropdown">Dropdown</option>
                  <option value="int">Integer</option>
                  <option value="text">Multiline Text</option>
                  <option value="boolean">Boolean</option>
                  <option value="datetime">Datetime</option>
                </select>
                <button
                  type="button"
                  onClick={() => onRemoveInput(idx)}
                  style={{
                    backgroundColor: "transparent",
                    border: "none",
                    color: "var(--status-danger-text)",
                    cursor: "pointer",
                    fontSize: "14px",
                    padding: "0 4px",
                  }}
                >
                  ✕
                </button>
              </div>

              {inp.type === "dropdown" && (
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    paddingLeft: "2px",
                  }}
                >
                  <span
                    style={{
                      fontSize: "10px",
                      color: "var(--text-muted)",
                      whiteSpace: "nowrap",
                    }}
                  >
                    Dropdown Options (comma separated):
                  </span>
                  <input
                    type="text"
                    placeholder="e.g. Ascending, Descending"
                    value={
                      rawDropdownOptions[idx] !== undefined
                        ? rawDropdownOptions[idx]
                        : inp.options
                          ? inp.options.join(", ")
                          : ""
                    }
                    onChange={(e) =>
                      onChangeRawDropdownOption(idx, e.target.value)
                    }
                    style={{
                      flex: 1,
                      padding: "3px 8px",
                      fontSize: "11px",
                      backgroundColor: "var(--bg-surface)",
                      border: "1px solid var(--border-color)",
                      color: "var(--text-main)",
                      borderRadius: "3px",
                    }}
                  />
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  </div>
);
