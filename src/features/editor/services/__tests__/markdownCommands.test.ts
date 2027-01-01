import { describe, it, expect } from "vitest";
import { EditorSelection, EditorState } from "@codemirror/state";
import {
  insertMarkdownLink,
  toggleInlineWrap,
  toggleTaskCheckboxText,
  toggleTaskListCheckbox,
} from "../markdownCommands";

function runCommand(
  doc: string,
  from: number,
  to: number,
  command: (target: {
    state: EditorState;
    dispatch: (tr: ReturnType<EditorState["update"]>) => void;
  }) => boolean,
): { doc: string; from: number; to: number } {
  let state = EditorState.create({
    doc,
    selection: EditorSelection.single(from, to),
  });
  command({
    state,
    dispatch: (tr) => {
      state = tr.state;
    },
  });
  return {
    doc: state.doc.toString(),
    from: state.selection.main.from,
    to: state.selection.main.to,
  };
}

describe("markdownCommands", () => {
  it("wraps and unwraps bold/italic/strikethrough/code markers", () => {
    const wrapped = runCommand("hello world", 6, 11, toggleInlineWrap("**"));
    expect(wrapped.doc).toBe("hello **world**");
    expect(wrapped.from).toBe(8);
    expect(wrapped.to).toBe(13);

    const unwrappedOuter = runCommand(
      wrapped.doc,
      wrapped.from,
      wrapped.to,
      toggleInlineWrap("**"),
    );
    expect(unwrappedOuter.doc).toBe("hello world");

    const unwrappedInner = runCommand(
      "hello **world**",
      6,
      15,
      toggleInlineWrap("**"),
    );
    expect(unwrappedInner.doc).toBe("hello world");

    const emptyWrap = runCommand("hello ", 6, 6, toggleInlineWrap("`"));
    expect(emptyWrap.doc).toBe("hello ``");
    expect(emptyWrap.from).toBe(7);
  });

  it("inserts links appropriately for text, URL, and empty selections", () => {
    const fromText = runCommand("Visit Scripta", 6, 13, insertMarkdownLink);
    expect(fromText.doc).toBe("Visit [Scripta](url)");
    expect(fromText.doc.slice(fromText.from, fromText.to)).toBe("url");

    const fromUrl = runCommand(
      "https://example.com",
      0,
      19,
      insertMarkdownLink,
    );
    expect(fromUrl.doc).toBe("[](https://example.com)");
    expect(fromUrl.from).toBe(1);

    const fromEmpty = runCommand("", 0, 0, insertMarkdownLink);
    expect(fromEmpty.doc).toBe("[text](url)");
    expect(fromEmpty.doc.slice(fromEmpty.from, fromEmpty.to)).toBe("text");
  });

  it("toggles task list checkbox syntax on individual and multiple lines", () => {
    expect(toggleTaskCheckboxText("- [ ] todo")).toBe("- [x] todo");
    expect(toggleTaskCheckboxText("- [x] done")).toBe("- [ ] done");
    expect(toggleTaskCheckboxText("- [X] done")).toBe("- [ ] done");
    expect(toggleTaskCheckboxText("  * item")).toBe("  * [ ] item");
    expect(toggleTaskCheckboxText("plain text")).toBe("- [ ] plain text");

    const multi = runCommand(
      "- [ ] one\n- [x] two\nthree",
      0,
      24,
      toggleTaskListCheckbox,
    );
    expect(multi.doc).toBe("- [x] one\n- [ ] two\n- [ ] three");
  });
});
