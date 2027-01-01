import { describe, it, expect } from "vitest";
import {
  hasMarkdownMathSyntax,
  renderMarkdownBlocks,
  renderMarkdownPipeline,
} from "../markdownPipeline";

describe("markdownPipeline", () => {
  it("detects math syntax outside code blocks and ignores currency amounts", () => {
    expect(hasMarkdownMathSyntax("Price is $5 and $10")).toBe(false);
    expect(hasMarkdownMathSyntax("```bash\necho $HOME\n```")).toBe(false);
    expect(hasMarkdownMathSyntax("Inline `$E=mc^2$` code")).toBe(false);
    expect(hasMarkdownMathSyntax("Inline $E = mc^2$ equation")).toBe(true);
    expect(hasMarkdownMathSyntax("$$\n\\sum_{i=1}^n i\n$$")).toBe(true);
  });

  it("attaches 1-based data-source-line attributes and extracts deduplicated TOC headings", async () => {
    const md = [
      "# Overview",
      "",
      "Intro paragraph.",
      "",
      "## Overview",
      "",
      "- First item",
      "- Second item",
    ].join("\n");

    const result = await renderMarkdownPipeline(md, { mathEnabled: false });

    expect(result.headings).toEqual([
      { id: "overview", text: "Overview", level: 1, line: 1 },
      { id: "overview-2", text: "Overview", level: 2, line: 5 },
    ]);

    const doc = new DOMParser().parseFromString(result.html, "text/html");
    expect(doc.querySelector("h1")?.getAttribute("data-source-line")).toBe("1");
    expect(doc.querySelector("p")?.getAttribute("data-source-line")).toBe("3");
    expect(doc.querySelector("h2")?.getAttribute("data-source-line")).toBe("5");
    const items = doc.querySelectorAll("li");
    expect(items[0]?.getAttribute("data-source-line")).toBe("7");
    expect(items[1]?.getAttribute("data-source-line")).toBe("8");
  });

  it("renders GFM alert callouts and safe external/internal links", async () => {
    const md = [
      "> [!TIP]",
      "> Helpful note here.",
      "",
      "[External](https://example.com) and [Jump](#details)",
    ].join("\n");

    const result = await renderMarkdownPipeline(md, { mathEnabled: false });
    const doc = new DOMParser().parseFromString(result.html, "text/html");

    const alert = doc.querySelector(".md-alert.md-alert-tip");
    expect(alert).not.toBeNull();
    expect(alert?.getAttribute("data-alert-type")).toBe("tip");
    expect(alert?.querySelector(".md-alert-title svg.md-alert-icon")).not.toBeNull();
    expect(alert?.textContent).toContain("Tip");
    expect(alert?.textContent).toContain("Helpful note here.");

    const links = doc.querySelectorAll("a");
    expect(links[0]?.getAttribute("target")).toBe("_blank");
    expect(links[0]?.getAttribute("rel")).toBe("noopener noreferrer");
    expect(links[1]?.getAttribute("href")).toBe("#details");
    expect(links[1]?.getAttribute("target")).toBeNull();
  });

  it("renders KaTeX math when enabled and skips when disabled", async () => {
    const md = "Inline $E = mc^2$\n\n$$\na^2 + b^2 = c^2\n$$";

    const enabled = await renderMarkdownPipeline(md, { mathEnabled: true });
    expect(enabled.hasMath).toBe(true);
    expect(enabled.html).toContain("katex");
    expect(enabled.html).toContain("md-math-block");

    const disabled = await renderMarkdownPipeline(md, { mathEnabled: false });
    expect(disabled.hasMath).toBe(false);
    expect(disabled.html).not.toContain("md-math-block");
  });

  it("respects breaks option and strips unsafe non-checkbox input tags", async () => {
    const md = 'Line one\nLine two\n\n<input type="text" value="xss" />\n\n- [ ] Task';
    const result = await renderMarkdownPipeline(md, {
      breaks: true,
      mathEnabled: false,
      interactiveCheckboxes: true,
    });
    const doc = new DOMParser().parseFromString(result.html, "text/html");

    expect(doc.querySelector("br")).not.toBeNull();
    expect(doc.querySelector('input[type="text"]')).toBeNull();
    const checkbox = doc.querySelector('input[type="checkbox"]');
    expect(checkbox).not.toBeNull();
    expect(checkbox?.hasAttribute("disabled")).toBe(false);
  });

  it("splits documents into typed React blocks, resolves reference links, and groups raw HTML", async () => {
    const md = [
      "# Title",
      "",
      "Read [Scripta][home].",
      "",
      "```mermaid",
      "flowchart TD",
      "  A --> B",
      "```",
      "",
      "```tree",
      "app/",
      "└── index.ts",
      "```",
      "",
      "```ts",
      "const x = 1;",
      "```",
      "",
      "```svg",
      '<svg width="20" height="20"><rect width="20" height="20" /></svg>',
      "```",
      "",
      '<svg width="10" height="10"><circle cx="5" cy="5" r="4" /></svg>',
      "",
      "<details>",
      "<summary>More</summary>",
      "",
      "**Hidden bold**",
      "",
      "</details>",
      "",
      "[home]: https://example.com",
    ].join("\n");

    const result = await renderMarkdownBlocks(md, { mathEnabled: false });
    expect(result.blocks.map((b) => b.kind)).toEqual([
      "html",
      "mermaid",
      "file-tree",
      "code",
      "svg",
      "svg",
      "html",
    ]);

    const firstHtml = result.blocks[0];
    expect(firstHtml.kind === "html" && firstHtml.html).toContain(
      'href="https://example.com"',
    );

    const fencedSvg = result.blocks[4];
    const inlineSvg = result.blocks[5];
    expect(fencedSvg.kind === "svg" && fencedSvg.origin).toBe("fenced");
    expect(inlineSvg.kind === "svg" && inlineSvg.origin).toBe("inline");

    const detailsHtml = result.blocks[6];
    expect(detailsHtml.kind === "html" && detailsHtml.html).toContain("<details>");
    expect(detailsHtml.kind === "html" && detailsHtml.html).toContain(
      "<strong>Hidden bold</strong>",
    );
  });
});
