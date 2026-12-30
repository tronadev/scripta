import { describe, expect, it, afterEach } from "vitest";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { cssExtension } from "../cssExtension";
import { closeActiveColorPicker } from "../inlineColorPickerPopover";

describe("cssColorSwatchExtension", () => {
  let view: EditorView | null = null;

  afterEach(() => {
    closeActiveColorPicker();
    view?.destroy();
    view = null;
  });

  it("renders inline color swatches for CSS color tokens and skips comments", () => {
    const parent = document.createElement("div");
    document.body.appendChild(parent);

    const doc = [
      "/* ignore #ff0000 inside comment */",
      ".card {",
      "  color: #10b981;",
      "  background: rgba(15, 23, 42, 0.8);",
      "  border-color: hsl(160, 84%, 39%);",
      "}",
    ].join("\n");

    view = new EditorView({
      state: EditorState.create({
        doc,
        extensions: [cssExtension()],
      }),
      parent,
    });

    const swatches = parent.querySelectorAll(".cm-css-color-swatch");
    expect(swatches).toHaveLength(3);
    expect(swatches[0].getAttribute("aria-label")).toContain("#10b981");
    expect(swatches[1].getAttribute("aria-label")).toContain(
      "rgba(15, 23, 42, 0.8)",
    );
    expect(swatches[2].getAttribute("aria-label")).toContain(
      "hsl(160, 84%, 39%)",
    );
    // Uses custom popover instead of native OS <input type="color">
    expect(parent.querySelector('input[type="color"]')).toBeNull();

    parent.remove();
  });

  it("opens custom Scripta popover on swatch click and converts color format live", async () => {
    const parent = document.createElement("div");
    document.body.appendChild(parent);

    view = new EditorView({
      state: EditorState.create({
        doc: ".a { color: #10b981; }",
        extensions: [cssExtension()],
      }),
      parent,
    });

    const swatch = parent.querySelector(".cm-css-color-swatch") as HTMLElement;
    expect(swatch).toBeTruthy();
    swatch.click();

    const popover = document.querySelector(".sc-cp-popover");
    expect(popover).toBeTruthy();
    // Must not be a direct child of #cm-tooltip-portal (which resets > * to 0x0).
    expect(popover?.parentElement?.id).not.toBe("cm-tooltip-portal");

    const rgbBtn = Array.from(
      popover!.querySelectorAll(".sc-cp-format-btn"),
    ).find((el) => el.textContent === "RGB") as HTMLButtonElement;
    expect(rgbBtn).toBeTruthy();
    rgbBtn.click();

    expect(view.state.doc.toString()).toBe(".a { color: rgb(16, 185, 129); }");

    // Wait for deferred document listeners before pressing Escape
    await Promise.resolve();
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(document.querySelector(".sc-cp-popover")).toBeNull();

    parent.remove();
  });
});
