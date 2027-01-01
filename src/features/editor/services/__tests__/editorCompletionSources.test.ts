import { describe, expect, it } from "vitest";
import { EditorState } from "@codemirror/state";
import {
  CompletionContext,
  type CompletionResult,
  type CompletionSource,
} from "@codemirror/autocomplete";
import {
  buildEditorAutocompleteExtension,
  detectMermaidDiagramKind,
  findEnclosingMermaidFence,
  isCodeLanguage,
  markdownCompletionSource,
  mermaidCompletionSource,
} from "../editorCompletionSources";

function runSource(
  doc: string,
  pos: number,
  source: CompletionSource,
  explicit = false,
): CompletionResult | null {
  const state = EditorState.create({ doc, selection: { anchor: pos } });
  return source(
    new CompletionContext(state, pos, explicit),
  ) as CompletionResult | null;
}

describe("editorCompletionSources", () => {
  it("classifies code vs prose languages accurately", () => {
    expect(isCodeLanguage("javascript")).toBe(true);
    expect(isCodeLanguage("typescript")).toBe(true);
    expect(isCodeLanguage("mermaid")).toBe(true);
    expect(isCodeLanguage("html")).toBe(true);
    expect(isCodeLanguage("css")).toBe(true);
    expect(isCodeLanguage("json")).toBe(true);
    expect(isCodeLanguage("python")).toBe(true);

    expect(isCodeLanguage("markdown")).toBe(false);
    expect(isCodeLanguage("plaintext")).toBe(false);
    expect(isCodeLanguage("csv")).toBe(false);
    expect(isCodeLanguage("other")).toBe(false);
  });

  it("provides Markdown code fences, GFM alerts, and snippets", () => {
    const fenceDoc = "```mer";
    const fenceRes = runSource(
      fenceDoc,
      fenceDoc.length,
      markdownCompletionSource,
      true,
    );
    expect(fenceRes?.options.map((o) => o.label)).toContain("```mermaid");

    const treeFenceDoc = "```";
    const treeFenceRes = runSource(
      treeFenceDoc,
      treeFenceDoc.length,
      markdownCompletionSource,
      false,
    );
    expect(treeFenceRes?.options.map((o) => o.label)).toEqual(
      expect.arrayContaining(["```mermaid", "```tree"]),
    );

    const alertDoc = "> [!N";
    const alertRes = runSource(
      alertDoc,
      alertDoc.length,
      markdownCompletionSource,
      true,
    );
    expect(alertRes?.options.map((o) => o.label)).toEqual(
      expect.arrayContaining(["> [!NOTE]", "> [!WARNING]", "> [!CAUTION]"]),
    );

    const explicitRes = runSource("", 0, markdownCompletionSource, true);
    expect(explicitRes?.options.map((o) => o.label)).toEqual(
      expect.arrayContaining([
        "table",
        "frontmatter",
        "mermaid-flowchart",
        "file-tree",
      ]),
    );
  });

  it("provides context-aware Mermaid completions and delegates inside Markdown fences", () => {
    const doc = "flow";
    const res = runSource(doc, doc.length, mermaidCompletionSource, false);
    expect(res?.options.map((o) => o.label)).toEqual(
      expect.arrayContaining([
        "flowchart TD",
        "flowchart LR",
        "sequenceDiagram",
        "timeline",
      ]),
    );

    const arrowDoc = "--";
    const arrowRes = runSource(
      arrowDoc,
      arrowDoc.length,
      mermaidCompletionSource,
      false,
    );
    expect(arrowRes?.options.map((o) => o.label)).toEqual(
      expect.arrayContaining(["-->", "-.->", "==>", "-->>"]),
    );

    // Context-aware sequenceDiagram skips flowchart subgraph
    expect(detectMermaidDiagramKind("sequenceDiagram\nAlice->>Bob: Hi")).toBe(
      "sequence",
    );
    const seqDoc = "sequenceDiagram\n  par";
    const seqRes = runSource(
      seqDoc,
      seqDoc.length,
      mermaidCompletionSource,
      false,
    );
    expect(seqRes?.options.map((o) => o.label)).toContain("participant");
    expect(seqRes?.options.map((o) => o.label)).not.toContain("subgraph");

    // Markdown fence delegation reuses mermaidCompletionSource directly
    const mdDoc = "# Doc\n\n```mermaid\nsequenceDiagram\n  act";
    expect(findEnclosingMermaidFence(mdDoc)).toBe("sequenceDiagram\n  act");
    const mdRes = runSource(mdDoc, mdDoc.length, markdownCompletionSource, false);
    expect(mdRes?.options.map((o) => o.label)).toContain("actor");
    expect(mdRes?.options.map((o) => o.label)).not.toContain("subgraph");

    // Closed fence no longer delegates
    const closedMd = "```mermaid\nsequenceDiagram\n```\n\nplain";
    expect(findEnclosingMermaidFence(closedMd)).toBeNull();
  });

  it("returns empty extension for off mode and valid extensions for smart/manual", () => {
    expect(buildEditorAutocompleteExtension("javascript", "off")).toEqual([]);
    expect(buildEditorAutocompleteExtension("markdown", "off")).toEqual([]);

    const smartJs = buildEditorAutocompleteExtension("javascript", "smart");
    expect(Array.isArray(smartJs) && smartJs.length > 0).toBe(true);

    const manualJs = buildEditorAutocompleteExtension("javascript", "manual");
    expect(Array.isArray(manualJs) && manualJs.length > 0).toBe(true);

    const smartMd = buildEditorAutocompleteExtension("markdown", "smart");
    expect(Array.isArray(smartMd) && smartMd.length > 0).toBe(true);
  });
});
