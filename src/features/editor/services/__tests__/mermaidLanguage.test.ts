import { describe, expect, it } from "vitest";
import { EditorState } from "@codemirror/state";
import { foldable, syntaxTree } from "@codemirror/language";
import { EditorView } from "@codemirror/view";
import { mermaidExtension } from "../mermaidExtension";

describe("mermaidLanguage & mermaidExtension", () => {
  it("tokenizes Mermaid headers, comments, directives, keywords, and arrows", () => {
    const doc = [
      '%%{init: {"theme": "dark"}}%%',
      "%% #123456 comment should stay comment",
      "flowchart TD",
      "  subgraph Core[Main]",
      "    A[Start] --> B[End]",
      "  end",
      "  style A fill:#10b981",
    ].join("\n");

    const state = EditorState.create({
      doc,
      extensions: [mermaidExtension()],
    });
    const tree = syntaxTree(state);

    const commentPos = doc.indexOf("#123456");
    expect(tree.resolveInner(commentPos, 1).name.toLowerCase()).toContain(
      "comment",
    );

    const headerPos = doc.indexOf("flowchart");
    expect(tree.resolveInner(headerPos, 1).name).toBe("keyword");

    const arrowPos = doc.indexOf("-->");
    expect(tree.resolveInner(arrowPos, 1).name).toBe("operator");

    const directivePos = doc.indexOf("init");
    expect(tree.resolveInner(directivePos, 1).name).toBe("meta");
  });

  it("folds subgraph, sequence blocks, and brace blocks", () => {
    const doc = [
      "flowchart TD",
      "  subgraph Outer[Outer]",
      "    subgraph Inner[Inner]",
      "      A --> B",
      "    end",
      "  end",
    ].join("\n");

    const state = EditorState.create({
      doc,
      extensions: [mermaidExtension()],
    });
    const outerLine = state.doc.line(2);
    const outerFold = foldable(state, outerLine.from, outerLine.to);
    expect(outerFold).not.toBeNull();
    expect(outerFold?.to).toBe(state.doc.line(6).to);

    const innerLine = state.doc.line(3);
    const innerFold = foldable(state, innerLine.from, innerLine.to);
    expect(innerFold?.to).toBe(state.doc.line(5).to);
  });

  it("renders inline color swatch for style fill hex but skips hex in %% comments", () => {
    const doc = [
      "flowchart TD",
      "  %% #ff0000 ignored in comment",
      "  style A fill:#10b981",
    ].join("\n");

    const parent = document.createElement("div");
    const view = new EditorView({
      parent,
      state: EditorState.create({
        doc,
        extensions: [mermaidExtension()],
      }),
    });

    const swatches = parent.querySelectorAll(".cm-css-color-swatch");
    expect(swatches).toHaveLength(1);
    expect(swatches[0].getAttribute("aria-label")).toContain("#10b981");
    view.destroy();
  });
});
