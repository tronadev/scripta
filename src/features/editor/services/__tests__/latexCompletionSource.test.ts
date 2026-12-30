import { describe, it, expect } from "vitest";
import { EditorState } from "@codemirror/state";
import { CompletionContext, type CompletionResult } from "@codemirror/autocomplete";
import {
  collectLatexLabels,
  isInsideLatexMath,
  latexCompletionSource,
} from "../latexCompletionSource";
import { latexFoldRange } from "../latexExtension";

function runCompletion(doc: string, pos = doc.length, explicit = false): CompletionResult | null {
  const state = EditorState.create({ doc });
  const ctx = new CompletionContext(state, pos, explicit);
  return latexCompletionSource(ctx) as CompletionResult | null;
}

describe("latexCompletionSource & folding", () => {
  it("detects math vs text cursor contexts accurately", () => {
    expect(isInsideLatexMath("Hello $a + ")).toBe(true);
    expect(isInsideLatexMath("Hello $a + b$ outside ")).toBe(false);
    expect(isInsideLatexMath("Price \\$5 outside ")).toBe(false);
    expect(isInsideLatexMath("\\begin{equation}\ne^{i\\pi}")).toBe(true);
    expect(isInsideLatexMath("\\begin{equation}\ne^{i\\pi}\n\\end{equation}\n")).toBe(false);
    expect(isInsideLatexMath("\\[\n\\int ")).toBe(true);
  });

  it("suggests dynamic \\label keys inside \\ref{ and \\eqref{", () => {
    const doc = "\\section{A}\\label{sec:intro}\n\\begin{equation}\\label{eq:euler}e^{i\\pi}+1=0\\end{equation}\nSee \\eqref{eq:";
    expect(collectLatexLabels(doc)).toEqual(["sec:intro", "eq:euler"]);
    const res = runCompletion(doc);
    expect(res).not.toBeNull();
    expect(res!.options.map((o) => o.label)).toContain("eq:euler");
    expect(res!.options.map((o) => o.label)).toContain("sec:intro");
  });

  it("suggests LaTeX environments inside \\begin{", () => {
    const res = runCompletion("\\begin{eq");
    expect(res).not.toBeNull();
    expect(res!.options.map((o) => o.label)).toContain("equation");
    expect(res!.options.map((o) => o.label)).toContain("align");
    expect(res!.options.map((o) => o.label)).toContain("tabular");
  });

  it("prioritizes math commands in math mode and text commands outside", () => {
    const mathRes = runCompletion("$\\fr");
    expect(mathRes!.options[0].label).toBe("\\frac");

    const textRes = runCompletion("\\sec");
    expect(textRes!.options[0].label).toBe("\\section");
  });

  it("folds matching \\begin{env}...\\end{env} and \\section blocks", () => {
    const doc = [
      "\\section{One}",
      "\\begin{equation}",
      "a + b = c",
      "\\end{equation}",
      "\\section{Two}",
      "Second body",
      "\\end{document}",
    ].join("\n");
    const state = EditorState.create({ doc });

    const sec1 = state.doc.line(1);
    const secFold = latexFoldRange(state, sec1.from, sec1.to);
    expect(secFold).not.toBeNull();
    expect(state.doc.lineAt(secFold!.to).number).toBe(4);

    const eqLine = state.doc.line(2);
    const eqFold = latexFoldRange(state, eqLine.from, eqLine.to);
    expect(eqFold).not.toBeNull();
    expect(state.doc.lineAt(eqFold!.to).number).toBe(3);
  });
});
