import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { printLiveElement } from "../printUtils";

describe("printLiveElement", () => {
  const originalTitle = document.title;

  beforeEach(() => {
    document.title = "Scripta - Text Editor & Live Viewer";
    document.body.innerHTML = "";
    document.head
      .querySelectorAll('style[data-scripta-print-style="true"]')
      .forEach((el) => el.remove());
  });

  afterEach(() => {
    window.dispatchEvent(new Event("afterprint"));
    document.title = originalTitle;
    vi.restoreAllMocks();
  });

  it("resets html/body for multi-page printing, injects light tokens, wraps code, and restores title on afterprint", () => {
    const printSpy = vi.spyOn(window, "print").mockImplementation(() => {});
    const source = document.createElement("div");
    source.innerHTML = "<h1>Hello</h1><pre><code>very long code</code></pre>";
    document.body.appendChild(source);

    let titleDuringPrint = "";
    printSpy.mockImplementation(() => {
      titleDuringPrint = document.title;
    });

    printLiveElement(source, {
      title: "showcase.md",
      extraCss: ".custom-print { color: red; }",
    });

    expect(printSpy).toHaveBeenCalledTimes(1);
    expect(titleDuringPrint).toBe("showcase.md");

    const styleEl = document.head.querySelector(
      'style[data-scripta-print-style="true"]',
    );
    expect(styleEl).not.toBeNull();
    const css = styleEl?.textContent ?? "";

    // Critical pagination reset
    expect(css).toContain("html,");
    expect(css).toContain("body {");
    expect(css).toContain("height: auto !important;");
    expect(css).toContain("overflow: visible !important;");

    // Full light accent + status tokens
    expect(css).toContain("--accent: #15803d !important;");
    expect(css).toContain("--accent-blue: #1d4ed8 !important;");
    expect(css).toContain("--status-info-text: #1e40af !important;");
    expect(css).toContain("--status-danger-text: #991b1b !important;");

    // Code wrapping & pagination helpers
    expect(css).toContain("white-space: pre-wrap !important;");
    expect(css).toContain("break-after: avoid;");
    expect(css).toContain("break-inside: avoid;");
    expect(css).toContain("[data-mermaid-dark-print=\"true\"]");
    expect(css).toContain(".custom-print { color: red; }");

    // Must not force height: auto on every descendant (protects checkboxes & icons)
    expect(css).not.toMatch(/#scripta-print-sandbox-\d+\s+\*\s*\{/);

    // Detached sandbox node exists during print
    const sandbox = document.body.querySelector(
      '[data-scripta-print-root="true"]',
    );
    expect(sandbox).not.toBeNull();

    // Cleanup on afterprint removes sandbox, style, and restores document.title
    window.dispatchEvent(new Event("afterprint"));
    expect(
      document.body.querySelector('[data-scripta-print-root="true"]'),
    ).toBeNull();
    expect(
      document.head.querySelector('style[data-scripta-print-style="true"]'),
    ).toBeNull();
    expect(document.title).toBe("Scripta - Text Editor & Live Viewer");
  });

  it("cleans up previous sandbox if printLiveElement is invoked twice before afterprint", () => {
    vi.spyOn(window, "print").mockImplementation(() => {});
    const first = document.createElement("p");
    first.textContent = "First";
    const second = document.createElement("p");
    second.textContent = "Second";

    printLiveElement(first, { title: "first.md" });
    printLiveElement(second, { title: "second.md" });

    const sandboxes = document.body.querySelectorAll(
      '[data-scripta-print-root="true"]',
    );
    expect(sandboxes).toHaveLength(1);
    expect(sandboxes[0].textContent).toBe("Second");
    expect(document.title).toBe("second.md");
  });
});
