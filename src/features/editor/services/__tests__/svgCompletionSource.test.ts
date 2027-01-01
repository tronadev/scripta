import { describe, expect, it } from "vitest";
import { EditorState } from "@codemirror/state";
import {
  CompletionContext,
  type CompletionResult,
} from "@codemirror/autocomplete";
import { svgCompletionSource } from "../svgCompletionSource";

function runCompletion(
  docWithCursor: string,
  explicit = false,
): CompletionResult | null {
  const pos = docWithCursor.indexOf("|");
  const doc = docWithCursor.slice(0, pos) + docWithCursor.slice(pos + 1);
  const state = EditorState.create({ doc });
  const ctx = new CompletionContext(state, pos, explicit);
  return svgCompletionSource(ctx) as CompletionResult | null;
}

describe("svgCompletionSource", () => {
  it("suggests SVG elements after <", () => {
    const res = runCompletion("<svg><li|</svg>");
    expect(res).not.toBeNull();
    const labels = res!.options.map((o) => o.label);
    expect(labels).toContain("line");
    expect(labels).toContain("linearGradient");
  });

  it("suggests tag-specific attributes inside open SVG tags", () => {
    const res = runCompletion('<svg><circle c| /></svg>');
    expect(res).not.toBeNull();
    const labels = res!.options.map((o) => o.label);
    expect(labels.slice(0, 3)).toEqual(["cx", "cy", "r"]);
    expect(labels).toContain("stroke");
  });

  it("does not suggest attribute names inside quoted values", () => {
    const res = runCompletion('<svg><rect fill="re|" /></svg>');
    expect(res).toBeNull();
  });

  it("suggests document ids dynamically inside url(#...) and href=\"#...\"", () => {
    const doc = `<svg>
  <defs>
    <linearGradient id="bg-grad"></linearGradient>
    <clipPath id="card-clip"></clipPath>
  </defs>
  <rect fill="url(#b|)" />
</svg>`;
    const res = runCompletion(doc);
    expect(res).not.toBeNull();
    const labels = res!.options.map((o) => o.label);
    expect(labels).toContain("bg-grad");
    expect(labels).toContain("card-clip");
    expect(res!.from).toBe(doc.indexOf("b|"));

    const hrefRes = runCompletion(
      `<svg><symbol id="icon-ok"></symbol><use href="#i|" /></svg>`,
    );
    expect(hrefRes).not.toBeNull();
    expect(hrefRes!.options.map((o) => o.label)).toContain("icon-ok");
  });
});
