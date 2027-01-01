import { describe, it, expect, vi, afterEach } from "vitest";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { history, undo } from "@codemirror/commands";
import { bookmarkStateField } from "../../services/bookmarkExtension";
import { createCodeMirrorBridge } from "../codeMirrorBridge";

describe("createCodeMirrorBridge", () => {
  const views: EditorView[] = [];

  const mountView = (doc: string) => {
    const parent = document.createElement("div");
    document.body.appendChild(parent);
    const view = new EditorView({
      state: EditorState.create({
        doc,
        extensions: [history(), bookmarkStateField],
      }),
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

  it("replaces active selection with undo support and returns false when empty", () => {
    const view = mountView("hello world");
    const bridge = createCodeMirrorBridge("primary", view);

    expect(bridge.replaceSelection("nope")).toBe(false);
    expect(bridge.getContent()).toBe("hello world");

    view.dispatch({ selection: { anchor: 6, head: 11 } });
    expect(bridge.replaceSelection("Scripta!")).toBe(true);
    expect(bridge.getContent()).toBe("hello Scripta!");
    expect(bridge.getSelection()).toBe("Scripta!");

    undo(view);
    expect(bridge.getContent()).toBe("hello world");
  });

  it("replaces entire document content in an undoable transaction", () => {
    const view = mountView("original content");
    const bridge = createCodeMirrorBridge("primary", view);

    bridge.replaceContent("updated content");
    expect(bridge.getContent()).toBe("updated content");

    undo(view);
    expect(bridge.getContent()).toBe("original content");
  });

  it("replaces a single 1-based line in place and supports scroll hooks", () => {
    const view = mountView("first\n- [ ] task\nthird");
    const bridge = createCodeMirrorBridge("primary", view);

    expect(bridge.replaceLine(0, "bad")).toBe(false);
    expect(bridge.replaceLine(99, "bad")).toBe(false);
    expect(bridge.replaceLine(2, "- [x] task")).toBe(true);
    expect(bridge.getContent()).toBe("first\n- [x] task\nthird");
    expect(bridge.replaceLine(2, "- [x] task")).toBe(false);

    undo(view);
    expect(bridge.getContent()).toBe("first\n- [ ] task\nthird");

    // jsdom lacks Range.prototype.getClientRects used by CodeMirror layout measurement;
    // stub lineBlock geometry to verify fractional line interpolation & scrollToLine math.
    const line2 = view.state.doc.line(2);
    vi.spyOn(view, "lineBlockAtHeight").mockReturnValue({
      from: line2.from,
      to: line2.to,
      top: 20,
      height: 20,
    } as ReturnType<typeof view.lineBlockAtHeight>);
    vi.spyOn(view, "lineBlockAt").mockReturnValue({
      from: line2.from,
      to: line2.to,
      top: 20,
      height: 20,
    } as ReturnType<typeof view.lineBlockAt>);

    view.scrollDOM.scrollTop = 30;
    expect(bridge.getTopVisibleLine()).toBeCloseTo(2.5, 5);

    bridge.scrollToLine(2.25);
    expect(view.scrollDOM.scrollTop).toBeCloseTo(25, 5);

    const unsubscribe = bridge.onScroll(() => {});
    unsubscribe();
  });

  it("manages bookmarks through the bridge without exposing EditorView", () => {
    const view = mountView("first\nsecond\nthird");
    const bridge = createCodeMirrorBridge("primary", view);

    expect(bridge.getBookmarks()).toEqual([]);
    expect(bridge.nextBookmark()).toBe(false);
    expect(bridge.prevBookmark()).toBe(false);

    bridge.toggleBookmark(1);
    bridge.toggleBookmark(3);
    expect(bridge.getBookmarks().map((b) => b.line)).toEqual([1, 3]);

    bridge.jumpToBookmark(1);
    expect(bridge.nextBookmark()).toBe(true);
    expect(bridge.getCursorSnapshot().line).toBe(3);

    expect(bridge.prevBookmark()).toBe(true);
    expect(bridge.getCursorSnapshot().line).toBe(1);

    bridge.clearBookmarks();
    expect(bridge.getBookmarks()).toEqual([]);
  });
});
