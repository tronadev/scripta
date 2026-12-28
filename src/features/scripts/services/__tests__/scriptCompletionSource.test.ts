import { describe, expect, it } from "vitest";
import { EditorState } from "@codemirror/state";
import {
  CompletionContext,
  type CompletionResult,
  type CompletionSource,
} from "@codemirror/autocomplete";
import {
  createScriptJsCompletionSource,
  createScriptJsonCompletionSource,
} from "../scriptCompletionSource";
import { STDLIB_ENTRIES } from "../../stdlib/metadata";
import type { ScriptInputDef } from "../../types/script.types";

function runCompletion(
  doc: string,
  pos: number,
  source: CompletionSource,
  explicit = false,
): CompletionResult | null {
  const state = EditorState.create({ doc, selection: { anchor: pos } });
  const ctx = new CompletionContext(state, pos, explicit);
  return source(ctx) as CompletionResult | null;
}

describe("scriptCompletionSource", () => {
  it("suggests all 40 stdlib helpers for context.utils. and context.functions.", () => {
    const source = createScriptJsCompletionSource(() => []);

    const utilsResult = runCompletion("context.utils.", 14, source);
    expect(utilsResult).not.toBeNull();
    expect(utilsResult?.options.length).toBe(STDLIB_ENTRIES.length);
    const utilsLabels = utilsResult?.options.map((o) => o.label) ?? [];
    for (const entry of STDLIB_ENTRIES) {
      expect(utilsLabels).toContain(entry.name);
    }

    const fnResult = runCompletion("context.functions.slu", 21, source);
    expect(fnResult).not.toBeNull();
    expect(fnResult?.from).toBe(18);
    expect(fnResult?.options.map((o) => o.label)).toContain("slugify");
  });

  it("suggests runtime context.* APIs and context.currentTab.* properties", () => {
    const source = createScriptJsCompletionSource(() => []);

    const ctxResult = runCompletion("context.", 8, source);
    const ctxLabels = ctxResult?.options.map((o) => o.label) ?? [];
    expect(ctxLabels).toEqual(
      expect.arrayContaining([
        "target",
        "targetText",
        "selectedText",
        "currentTab",
        "utils",
        "functions",
        "getTab",
        "getAllTabs",
        "createTab",
        "replaceCurrentTab",
        "replaceSelection",
        "appendToCurrentTab",
        "log",
        "fetch",
      ]),
    );

    const tabResult = runCompletion("context.currentTab?.", 20, source);
    const tabLabels = tabResult?.options.map((o) => o.label) ?? [];
    expect(tabLabels).toEqual([
      "id",
      "name",
      "content",
      "language",
      "selectedText",
    ]);
  });

  it("dynamically reflects live inputs.* definitions without recreating source", () => {
    let inputs: ScriptInputDef[] = [
      {
        name: "delimiter",
        label: "Delimiter",
        type: "string",
        defaultValue: ",",
      },
    ];
    const source = createScriptJsCompletionSource(() => inputs);

    const first = runCompletion("inputs.", 7, source);
    expect(first?.options.map((o) => o.label)).toEqual(["delimiter"]);

    // Update inputs in place and verify completion reflects immediately
    inputs = [
      ...inputs,
      {
        name: "mode",
        label: "Mode",
        type: "dropdown",
        options: ["Encode", "Decode"],
      },
      {
        name: "invalid name",
        label: "Bad",
        type: "string",
      },
    ];

    const second = runCompletion("inputs.", 7, source);
    expect(second?.options.map((o) => o.label)).toEqual(["delimiter", "mode"]);
  });

  it("suggests top-level context/inputs/run only when not after a dot", () => {
    const source = createScriptJsCompletionSource(() => []);

    const top = runCompletion("con", 3, source);
    expect(top?.options.map((o) => o.label)).toEqual(
      expect.arrayContaining(["context", "inputs", "run"]),
    );

    const afterOtherDot = runCompletion("foo.con", 7, source);
    expect(afterOtherDot).toBeNull();
  });

  it("provides schema keys and enum values in JSON mode", () => {
    const source = createScriptJsonCompletionSource();

    const targetDoc = '{ "target": "t';
    const targetRes = runCompletion(targetDoc, targetDoc.length, source);
    expect(targetRes?.options.map((o) => o.label)).toEqual([
      "tab",
      "selection",
      "none",
    ]);

    const typeDoc = '{ "type": "';
    const typeRes = runCompletion(typeDoc, typeDoc.length, source);
    expect(typeRes?.options.map((o) => o.label)).toEqual(
      expect.arrayContaining([
        "string",
        "text",
        "int",
        "boolean",
        "dropdown",
        "tab",
        "datetime",
      ]),
    );

    const keyDoc = '{ "na';
    const keyRes = runCompletion(keyDoc, keyDoc.length, source);
    expect(keyRes?.options.map((o) => o.label)).toEqual(
      expect.arrayContaining(["name", "target", "inputs", "code", "sampleTest"]),
    );
  });
});
