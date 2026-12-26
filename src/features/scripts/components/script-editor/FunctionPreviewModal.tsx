import React from "react";
import type { ScriptEmbeddedFunction } from "../../types/script.types";
import { FunctionEditor } from "../FunctionEditor";
import { Z_INDEX } from "../../../../core/constants/zIndex";

interface FunctionPreviewModalProps {
  previewFunction: ScriptEmbeddedFunction;
  onClose: () => void;
}

export const FunctionPreviewModal: React.FC<FunctionPreviewModalProps> = ({
  previewFunction,
  onClose,
}) => (
  <div
    style={{
      position: "fixed",
      inset: 0,
      backgroundColor: "rgba(0, 0, 0, 0.5)",
      backdropFilter: "blur(2px)",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      zIndex: Z_INDEX.MODAL_SECONDARY,
      padding: "16px",
    }}
    onClick={onClose}
  >
    <div
      className="w-[920px] max-w-[95vw] h-[85vh] max-h-[85vh] bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-lg shadow-2xl flex flex-col overflow-hidden text-[var(--text-main)]"
      style={{ boxShadow: "0 16px 40px rgba(0, 0, 0, 0.5)" }}
      onClick={(e) => e.stopPropagation()}
    >
      <div
        style={{
          padding: "12px 18px",
          borderBottom: "1px solid var(--border-color)",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          backgroundColor: "var(--bg-app)",
          flexShrink: 0,
        }}
      >
        <h3 style={{ margin: 0, fontSize: "15px", fontWeight: 600 }}>
          View Function: {previewFunction.name}
        </h3>
        <button
          type="button"
          onClick={onClose}
          style={{
            background: "none",
            border: "none",
            color: "var(--text-muted)",
            cursor: "pointer",
            fontSize: "18px",
            padding: "0 4px",
          }}
        >
          ✕
        </button>
      </div>

      <div
        style={{
          flex: 1,
          overflow: "hidden",
          padding: "16px",
          display: "flex",
          flexDirection: "column",
        }}
      >
        <FunctionEditor
          func={{
            id: previewFunction.id,
            name: previewFunction.name,
            description: previewFunction.description || "",
            params: previewFunction.params,
            paramDefs: previewFunction.paramDefs,
            code: previewFunction.code,
            isBuiltin: previewFunction.source === "builtin",
            createdAt: 0,
            updatedAt: 0,
          }}
          readOnly={true}
          onCancel={onClose}
        />
      </div>
    </div>
  </div>
);
