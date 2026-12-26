import React from "react";
import { SampleDataRunner } from "../common/SampleDataRunner";

interface ScriptMetadataTabProps {
  isActive: boolean;
  group: string;
  version: string;
  author: string;
  sampleInput: string;
  sampleOutput: string;
  isRunningTest: boolean;
  isVerified: boolean;
  testError: string | null;
  onChangeGroup: (value: string) => void;
  onChangeVersion: (value: string) => void;
  onChangeAuthor: (value: string) => void;
  onChangeSampleInput: (value: string) => void;
  onGenerateSampleInput: () => void;
  onRunTest: () => void;
}

export const ScriptMetadataTab: React.FC<ScriptMetadataTabProps> = ({
  isActive,
  group,
  version,
  author,
  sampleInput,
  sampleOutput,
  isRunningTest,
  isVerified,
  testError,
  onChangeGroup,
  onChangeVersion,
  onChangeAuthor,
  onChangeSampleInput,
  onGenerateSampleInput,
  onRunTest,
}) => (
  <div
    style={{
      display: isActive ? "flex" : "none",
      flexDirection: "column",
      gap: "10px",
      flex: 1,
      overflow: "hidden",
    }}
  >
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "1.2fr 1fr 1fr",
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
          Group / Category
        </label>
        <input
          type="text"
          value={group}
          onChange={(e) => onChangeGroup(e.target.value)}
          style={{
            width: "100%",
            padding: "6px 8px",
            backgroundColor: "var(--bg-editor)",
            border: "1px solid var(--border-color)",
            color: "var(--text-main)",
            borderRadius: "4px",
            fontSize: "12px",
          }}
          placeholder="e.g. Text Tools, Formatting"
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
          Version
        </label>
        <input
          type="text"
          value={version}
          onChange={(e) => onChangeVersion(e.target.value)}
          style={{
            width: "100%",
            padding: "6px 8px",
            backgroundColor: "var(--bg-editor)",
            border: "1px solid var(--border-color)",
            color: "var(--text-main)",
            borderRadius: "4px",
            fontSize: "12px",
          }}
          placeholder="1.0.0"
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
          Author
        </label>
        <input
          type="text"
          value={author}
          onChange={(e) => onChangeAuthor(e.target.value)}
          style={{
            width: "100%",
            padding: "6px 8px",
            backgroundColor: "var(--bg-editor)",
            border: "1px solid var(--border-color)",
            color: "var(--text-main)",
            borderRadius: "4px",
            fontSize: "12px",
          }}
          placeholder="e.g. Trong / Contributor"
        />
      </div>
    </div>

    <div
      style={{
        height: "1px",
        backgroundColor: "var(--border-color)",
        margin: "2px 0",
      }}
    />

    <SampleDataRunner
      sampleInput={sampleInput}
      onChangeSampleInput={onChangeSampleInput}
      sampleOutput={sampleOutput}
      onGenerate={onGenerateSampleInput}
      onRun={onRunTest}
      isRunning={isRunningTest}
      isVerified={isVerified}
      error={testError}
      readOnly={false}
      inputPlaceholder="const inputs = { ... };\nreturn await run(inputs, context);"
    />
  </div>
);
