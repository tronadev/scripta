import { describe, expect, it, afterEach } from "vitest";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { html } from "@codemirror/lang-html";
import { cssExtension } from "../cssExtension";
import { cssColorSwatchExtension } from "../cssColorSwatch";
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

  it("skips fragment references like url(#abc) and href=\"#def\" in SVG/HTML", () => {
    const parent = document.createElement("div");
    document.body.appendChild(parent);

    const svgDoc = [
      '<svg xmlns="http://www.w3.org/2000/svg">',
      '  <rect fill="url(#abc)" stroke="#10b981" />',
      '  <a href="#def"><circle fill="#ff00aa" /></a>',
      "  <!-- #123456 -->",
      "</svg>",
    ].join("\n");

    view = new EditorView({
      state: EditorState.create({
        doc: svgDoc,
        extensions: [html(), cssColorSwatchExtension],
      }),
      parent,
    });

    const swatches = Array.from(
      parent.querySelectorAll(".cm-css-color-swatch"),
    ).map((el) => el.getAttribute("aria-label"));
    expect(swatches).toEqual([
      "Color swatch for #10b981",
      "Color swatch for #ff00aa",
    ]);

    parent.remove();
  });
});
