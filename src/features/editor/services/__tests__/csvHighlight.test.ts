import { describe, it, expect } from "vitest";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { csvHighlightExtension } from "../csvHighlight";

describe("csvHighlightExtension", () => {
  it("applies rainbow column, header, and error decorations cleanly", () => {
    const parent = document.createElement("div");
    document.body.appendChild(parent);

    const doc = [
      "id,name,score",
      "1,Alice,96.5",
      "2,BrokenRow",
      '3,"Unclosed,value',
    ].join("\n");

    const state = EditorState.create({
      doc,
      selection: { anchor: doc.indexOf("Alice") + 1 },
      extensions: [csvHighlightExtension()],
    });

    const view = new EditorView({ state, parent });

    try {
      expect(parent.querySelector(".cm-csv-header-line")).not.toBeNull();
      expect(parent.querySelector(".cm-csv-col-0")).not.toBeNull();
      expect(parent.querySelector(".cm-csv-col-1")).not.toBeNull();
      expect(parent.querySelector(".cm-csv-col-2")).not.toBeNull();
      expect(parent.querySelector(".cm-csv-delimiter")).not.toBeNull();
      expect(parent.querySelectorAll(".cm-csv-error-line")).toHaveLength(2);
      expect(parent.querySelector(".cm-csv-unclosed-quote")).not.toBeNull();
      expect(parent.querySelector(".cm-csv-col-tooltip")).toHaveTextContent(
        "Col 2: name",
      );
    } finally {
      view.destroy();
      parent.remove();
    }
  });

  it("disables rainbow colors and column tooltip independently while preserving header and error highlights", () => {
    const parent = document.createElement("div");
    document.body.appendChild(parent);

    const doc = ["id,name,score", "1,Alice,96.5", "2,BrokenRow"].join("\n");

    const state = EditorState.create({
      doc,
      selection: { anchor: doc.indexOf("Alice") + 1 },
      extensions: [
        csvHighlightExtension({ rainbowColors: false, columnTooltip: false }),
      ],
    });

    const view = new EditorView({ state, parent });

    try {
      expect(parent.querySelector(".cm-csv-header-line")).not.toBeNull();
      expect(parent.querySelector(".cm-csv-header")).not.toBeNull();
      expect(parent.querySelector(".cm-csv-delimiter")).not.toBeNull();
      expect(parent.querySelectorAll(".cm-csv-error-line")).toHaveLength(1);
      expect(parent.querySelector(".cm-csv-col-0")).toBeNull();
      expect(parent.querySelector(".cm-csv-col-tooltip")).toBeNull();
    } finally {
      view.destroy();
      parent.remove();
    }
  });
});
