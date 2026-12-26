import { describe, it, expect, vi, afterEach } from "vitest";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { createCodeMirrorBridge } from "../codeMirrorBridge";

describe("createCodeMirrorBridge", () => {
  const views: EditorView[] = [];

  const mountView = (doc: string) => {
    const parent = document.createElement("div");
    document.body.appendChild(parent);
    const view = new EditorView({
      state: EditorState.create({ doc }),
      parent,
    });
    views.push(view);
    return view;
  };

  afterEach(() => {
    while (views.length > 0) {
      const v = views.pop()!;
      v.dom.parentElement?.remove();
      v.destroy();
    }
  });

  it("reads content, navigates by line/offset, and reports cursor snapshot", () => {
    const view = mountView("alpha\nbeta\ngamma");
    const onFlush = vi.fn();
    const bridge = createCodeMirrorBridge("split-right", view, onFlush);

    expect(bridge.paneId).toBe("split-right");
    expect(bridge.getContent()).toBe("alpha\nbeta\ngamma");

    bridge.goToLine(2, 3);
    expect(bridge.getCursorSnapshot()).toEqual({
      line: 2,
      col: 3,
      maxLines: 3,
      offset: 8,
      maxOffset: 16,
    });

    bridge.goToOffset(0);
    expect(bridge.getCursorSnapshot().line).toBe(1);
    expect(bridge.getCursorSnapshot().col).toBe(1);

    bridge.flush();
    expect(onFlush).toHaveBeenCalledTimes(1);
  });

  it("inserts text at cursor and exposes selection", () => {
    const view = mountView("hello world");
    view.dispatch({ selection: { anchor: 6, head: 11 } });
    const bridge = createCodeMirrorBridge("primary", view);

    expect(bridge.getSelection()).toBe("world");
    bridge.insertText("Scripta");
    expect(bridge.getContent()).toBe("hello Scripta");
  });
});
