import { describe, expect, it } from "vitest";
import {
  compileCssPreviewDoc,
  escapeStyleContent,
  extractLinkedStylesheetHrefs,
  findTargetHtmlInGroup,
  normalizeLocalStylesheetName,
  resolveHtmlWithGroupedCss,
} from "../tabGroupAssetResolver";

describe("tabGroupAssetResolver", () => {
  it("normalizes local stylesheet hrefs and ignores external URLs", () => {
    expect(normalizeLocalStylesheetName("styles.css")).toBe("styles.css");
    expect(normalizeLocalStylesheetName("./styles.css?v=2#top")).toBe(
      "styles.css",
    );
    expect(normalizeLocalStylesheetName("/assets/Theme.CSS")).toBe("theme.css");
    expect(normalizeLocalStylesheetName("https://cdn.example.com/a.css")).toBeNull();
    expect(normalizeLocalStylesheetName("http://example.com/a.css")).toBeNull();
    expect(normalizeLocalStylesheetName("//cdn.example.com/a.css")).toBeNull();
    expect(normalizeLocalStylesheetName("data:text/css,body{}")).toBeNull();
  });

  it("extracts stylesheet hrefs while ignoring HTML comments and non-stylesheet links", () => {
    const html = `
      <head>
        <!-- <link rel="stylesheet" href="commented.css" /> -->
        <link rel="icon" href="favicon.ico" />
        <link rel="stylesheet" href="./base.css?v=1">
        <link rel='alternate stylesheet' href='/theme.css'>
        <link rel="stylesheet" href="https://cdn.example.com/ext.css">
      </head>
    `;
    expect(extractLinkedStylesheetHrefs(html)).toEqual([
      "base.css",
      "theme.css",
    ]);
  });

  it("replaces matching sibling CSS links with escaped inline style tags", () => {
    const html = `<!DOCTYPE html><html><head>
      <!-- <link rel="stylesheet" href="sample.css" /> -->
      <link rel="stylesheet" href="./sample.css?v=3" />
      <link rel="stylesheet" href="missing.css" />
    </head><body></body></html>`;

    const result = resolveHtmlWithGroupedCss(html, [
      {
        id: "css-1",
        name: "sample.css",
        content: `.a { content: "</style>"; color: #10b981; }`,
      },
    ]);

    expect(result.linkedCssNames).toEqual(["sample.css"]);
    expect(result.linkedCssIds).toEqual(["css-1"]);
    expect(result.html).toContain('data-scripta-linked-css="sample.css"');
    expect(result.html).toContain("<\\/style>");
    expect(result.html).toContain('<!-- <link rel="stylesheet" href="sample.css" /> -->');
    expect(result.html).toContain('<link rel="stylesheet" href="missing.css" />');
  });

  it("selects target HTML in group preferring preferredId, then explicit <link>, then first", () => {
    const htmlA = {
      id: "h1",
      name: "about.html",
      content: "<html><head></head><body>About</body></html>",
    };
    const htmlB = {
      id: "h2",
      name: "index.html",
      content:
        '<html><head><link rel="stylesheet" href="main.css"></head><body>Hi</body></html>',
    };

    const auto = findTargetHtmlInGroup(
      { id: "c1", name: "main.css" },
      [htmlA, htmlB],
    );
    expect(auto?.tab.id).toBe("h2");
    expect(auto?.linkedViaTag).toBe(true);

    const preferred = findTargetHtmlInGroup(
      { id: "c1", name: "main.css" },
      [htmlA, htmlB],
      "h1",
    );
    expect(preferred?.tab.id).toBe("h1");
    expect(preferred?.linkedViaTag).toBe(false);

    const fallback = findTargetHtmlInGroup(
      { id: "c2", name: "other.css" },
      [htmlA, htmlB],
    );
    expect(fallback?.tab.id).toBe("h1");
    expect(fallback?.linkedViaTag).toBe(false);
  });

  it("compiles full HTML documents without wrapping flex layout and handles $ replacements safely", () => {
    const html = `<!DOCTYPE html><html><head><title>Test</title></head><body><main>Hi</main></body></html>`;
    const css = `.card::after { content: "$& $' $1"; }`;
    const compiled = compileCssPreviewDoc({
      cssContent: css,
      cssTabName: "card.css",
      htmlContent: html,
    });

    expect(compiled).toContain('data-scripta-active-css="card.css"');
    expect(compiled).toContain(`content: "$& $' $1";`);
    expect(compiled).not.toContain("justify-content: center");
  });

  it("compiles HTML fragments with requested canvas theme", () => {
    const lightDoc = compileCssPreviewDoc({
      cssContent: ".box { color: red; }",
      cssTabName: "test.css",
      htmlContent: '<div class="box">Box</div>',
      canvasTheme: "light",
    });
    expect(lightDoc).toContain("background: #f8fafc;");

    const checkerDoc = compileCssPreviewDoc({
      cssContent: ".box { color: red; }",
      cssTabName: "test.css",
      htmlContent: '<div class="box">Box</div>',
      canvasTheme: "checkerboard",
    });
    expect(checkerDoc).toContain("linear-gradient(45deg, #e2e8f0 25%");
  });

  it("escapes closing style tags case-insensitively", () => {
    expect(escapeStyleContent("a{}</STYLE>b</style>")).toBe(
      "a{}<\\/style>b<\\/style>",
    );
  });
});
