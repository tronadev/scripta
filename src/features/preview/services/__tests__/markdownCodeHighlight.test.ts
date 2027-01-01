import { describe, it, expect } from "vitest";
import {
  formatCodeLanguageLabel,
  highlightCodeElement,
  tokenizeCode,
} from "../markdownCodeHighlight";

describe("markdownCodeHighlight", () => {
  it("formats common language tags into readable labels", () => {
    expect(formatCodeLanguageLabel("ts")).toBe("TypeScript");
    expect(formatCodeLanguageLabel("js")).toBe("JavaScript");
    expect(formatCodeLanguageLabel("py")).toBe("Python");
    expect(formatCodeLanguageLabel("sh")).toBe("Shell");
    expect(formatCodeLanguageLabel("")).toBe("Text");
    expect(formatCodeLanguageLabel("zig")).toBe("zig");
  });

  it("tokenizes TypeScript keywords, types, functions, and template strings", () => {
    const code = "export function greet(name: string): string {\n  return `Hello, ${name}!`;\n}";
    const tokens = tokenizeCode(code, "ts");

    expect(tokens.map((t) => t.value).join("")).toBe(code);
    expect(tokens.some((t) => t.kind === "keyword" && t.value === "export")).toBe(true);
    expect(tokens.some((t) => t.kind === "keyword" && t.value === "function")).toBe(true);
    expect(tokens.some((t) => t.kind === "fn" && t.value === "greet")).toBe(true);
    expect(tokens.some((t) => t.kind === "type" && t.value === "string")).toBe(true);
    expect(tokens.some((t) => t.kind === "string" && t.value === "`Hello, ${name}!`")).toBe(true);
  });

  it("tokenizes Python, HTML, JSON, SQL, and Diff snippets accurately", () => {
    const py = '# note\ndef add(a, b):\n    return a + 1';
    expect(tokenizeCode(py, "py").some((t) => t.kind === "comment")).toBe(true);
    expect(tokenizeCode(py, "py").some((t) => t.kind === "keyword" && t.value === "def")).toBe(true);

    const html = '<div class="box">hi</div>';
    expect(tokenizeCode(html, "html").some((t) => t.kind === "tag" && t.value === "<div")).toBe(true);
    expect(tokenizeCode(html, "html").some((t) => t.kind === "attr" && t.value === "class")).toBe(true);
    expect(tokenizeCode(html, "html").some((t) => t.kind === "string" && t.value === '"box"')).toBe(true);

    const json = '{"ok": true, "count": 42}';
    expect(tokenizeCode(json, "json").some((t) => t.kind === "attr" && t.value === '"ok"')).toBe(true);
    expect(tokenizeCode(json, "json").some((t) => t.kind === "keyword" && t.value === "true")).toBe(true);
    expect(tokenizeCode(json, "json").some((t) => t.kind === "number" && t.value === "42")).toBe(true);

    const sql = "select * from users where id = 1;";
    expect(tokenizeCode(sql, "sql").some((t) => t.kind === "keyword" && t.value === "select")).toBe(true);

    const diff = "@@ -1 +1 @@\n-old\n+new";
    expect(tokenizeCode(diff, "diff").some((t) => t.kind === "tag" && t.value.startsWith("-old"))).toBe(true);
    expect(tokenizeCode(diff, "diff").some((t) => t.kind === "string" && t.value.startsWith("+new"))).toBe(true);
  });

  it("highlights DOM code elements safely without altering textContent or injecting HTML", () => {
    const codeEl = document.createElement("code");
    const raw = 'const s = "<img src=x onerror=alert(1)>";';
    codeEl.textContent = raw;

    const highlighted = highlightCodeElement(codeEl, "ts");
    expect(highlighted).toBe(true);
    expect(codeEl.dataset.highlighted).toBe("true");
    expect(codeEl.textContent).toBe(raw);
    expect(codeEl.querySelector("img")).toBeNull();
    expect(codeEl.querySelector(".md-tok-keyword")?.textContent).toBe("const");
    expect(codeEl.querySelector(".md-tok-string")?.textContent).toBe('"<img src=x onerror=alert(1)>"');
  });

  it("leaves unknown plain-text languages untouched", () => {
    const codeEl = document.createElement("code");
    codeEl.textContent = "plain text";
    expect(highlightCodeElement(codeEl, "unknown-lang")).toBe(false);
    expect(codeEl.querySelector("span")).toBeNull();
  });
});
