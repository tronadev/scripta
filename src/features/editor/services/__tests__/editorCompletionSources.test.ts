import { describe, expect, it } from "vitest";
import { EditorState } from "@codemirror/state";
import {
  CompletionContext,
  type CompletionResult,
  type CompletionSource,
} from "@codemirror/autocomplete";
import {
  buildEditorAutocompleteExtension,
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
      expect.arrayContaining(["table", "frontmatter", "mermaid-flowchart"]),
    );
  });

  it("provides Mermaid diagram headers, keywords, and arrows", () => {
    const doc = "flow";
    const res = runSource(doc, doc.length, mermaidCompletionSource, false);
    expect(res?.options.map((o) => o.label)).toEqual(
      expect.arrayContaining(["flowchart TD", "flowchart LR", "sequenceDiagram"]),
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
