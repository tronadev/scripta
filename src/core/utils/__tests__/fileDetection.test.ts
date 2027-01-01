import { describe, it, expect } from "vitest";
import {
  detectLanguageFromFilename,
  getDefaultExtensionForLanguage,
  replaceFileExtension,
  getPreviewTypeForLanguage,
  formatByteSize,
  detectLineEnding,
  detectLanguageFromContent,
  detectLanguageFromContentDetailed,
  shouldSuggestLanguage,
} from "../fileDetection";

describe("fileDetection", () => {
  describe("detectLanguageFromFilename", () => {
    it("detects common code, document, and diagram extensions", () => {
      expect(detectLanguageFromFilename("notes.md")).toEqual({
        language: "markdown",
        previewType: "markdown",
      });
      expect(detectLanguageFromFilename("diagram.mmd")).toEqual({
        language: "mermaid",
        previewType: "mermaid",
      });
      expect(detectLanguageFromFilename("app.tsx")).toEqual({
        language: "typescript",
        previewType: "console",
      });
      expect(detectLanguageFromFilename("script.py")).toEqual({
        language: "python",
        previewType: "console",
      });
      expect(detectLanguageFromFilename("data.csv")).toEqual({
        language: "csv",
        previewType: "csv",
      });
      expect(detectLanguageFromFilename("paper.tex")).toEqual({
        language: "latex",
        previewType: "latex",
      });
      expect(detectLanguageFromFilename("photo.PNG")).toEqual({
        language: "plaintext",
        previewType: "image",
      });
    });

    it("falls back to plaintext/text for missing extensions, dotfiles, and trailing dots, and other/none for unknown extensions", () => {
      expect(detectLanguageFromFilename("README")).toEqual({
        language: "plaintext",
        previewType: "text",
      });
      expect(detectLanguageFromFilename(".gitignore")).toEqual({
        language: "plaintext",
        previewType: "text",
      });
      expect(detectLanguageFromFilename(".env")).toEqual({
        language: "plaintext",
        previewType: "text",
      });
      expect(detectLanguageFromFilename("notes.")).toEqual({
        language: "plaintext",
        previewType: "text",
      });
      expect(detectLanguageFromFilename("archive.xyz")).toEqual({
        language: "other",
        previewType: "none",
      });
    });
  });

  describe("extension helpers", () => {
    it("returns default extensions and replaces file extensions", () => {
      expect(getDefaultExtensionForLanguage("typescript")).toBe("ts");
      expect(getDefaultExtensionForLanguage("mermaid")).toBe("mmd");
      expect(getDefaultExtensionForLanguage("latex")).toBe("tex");
      expect(replaceFileExtension("notes.md", "html")).toBe("notes.html");
      expect(replaceFileExtension("untitled", "txt")).toBe("untitled.txt");
    });

    it("maps language to preview type", () => {
      expect(getPreviewTypeForLanguage("markdown")).toBe("markdown");
      expect(getPreviewTypeForLanguage("javascript")).toBe("console");
      expect(getPreviewTypeForLanguage("json")).toBe("json");
      expect(getPreviewTypeForLanguage("yaml")).toBe("none");
    });
  });

  describe("formatByteSize & detectLineEnding", () => {
    it("formats bytes, KB, and MB", () => {
      expect(formatByteSize(512)).toBe("512 B");
      expect(formatByteSize(2048)).toBe("2.0 KB");
      expect(formatByteSize(2 * 1024 * 1024)).toBe("2.00 MB");
    });

    it("detects CRLF vs LF", () => {
      expect(detectLineEnding("a\r\nb")).toBe("CRLF");
      expect(detectLineEnding("a\nb")).toBe("LF");
    });
  });

  describe("detectLanguageFromContent", () => {
    it("detects JSON, HTML, SVG, Python, TypeScript, Mermaid, CSV, and LaTeX", () => {
      expect(detectLanguageFromContent('{"name":"Scripta","v":1}')).toBe(
        "json",
      );
      expect(detectLanguageFromContent("<!DOCTYPE html><html></html>")).toBe(
        "html",
      );
      expect(
        detectLanguageFromContent('<svg xmlns="http://www.w3.org/2000/svg"/>'),
      ).toBe("svg");
      expect(
        detectLanguageFromContent(
          '# Diagram\n\n<svg xmlns="http://www.w3.org/2000/svg"><circle r="10"/></svg>',
        ),
      ).toBe("markdown");
      expect(
        detectLanguageFromContent(
          [
            "# Showcase",
            "",
            "```python",
            "def greet(name):",
            "    print(name)",
            "```",
            "",
            "```svg",
            '<svg xmlns="http://www.w3.org/2000/svg"><circle r="10"/></svg>',
            "```",
            "",
            "```html",
            "<div><p>Hello</p></div>",
            "```",
          ].join("\n"),
        ),
      ).toBe("markdown");
      expect(detectLanguageFromContent("def greet(name):\n  print(name)")).toBe(
        "python",
      );
      expect(
        detectLanguageFromContent(
          'import { useState } from "react";\ninterface Props { id: string; }',
        ),
      ).toBe("typescript");
      expect(detectLanguageFromContent("flowchart TD\n  A --> B")).toBe(
        "mermaid",
      );
      expect(
        detectLanguageFromContent("name,age,city\nAlice,30,Hanoi\nBob,25,DN"),
      ).toBe("csv");
      expect(
        detectLanguageFromContent(
          "\\documentclass{article}\n\\begin{document}\nHello\n\\end{document}",
        ),
      ).toBe("latex");
    });

    it("returns null for short content", () => {
      expect(detectLanguageFromContent("hi")).toBeNull();
    });

    it("keeps Markdown detection accurate with Unicode headings, inline HTML, prose mentioning Python, and fenced code blocks", () => {
      expect(
        detectLanguageFromContent(
          [
            "# Giới thiệu Scripta",
            "",
            "## 🚀 Welcome",
            "",
            '<div align="center"><h1>Title</h1></div>',
            "",
            "We import data regularly and mention `import os` and `print()` inline.",
            "",
            "- Mục một",
            "- Mục hai",
          ].join("\n"),
        ),
      ).toBe("markdown");
    });

    it("detects TSX/JSX and plain JavaScript accurately without falling into HTML", () => {
      expect(
        detectLanguageFromContent(
          [
            'import React from "react";',
            "interface BadgeProps { label: string; }",
            "export const Badge = ({ label }: BadgeProps) => (",
            "  <div><span>{label}</span></div>",
            ");",
          ].join("\n"),
        ),
      ).toBe("typescript");

      expect(
        detectLanguageFromContent("function add(a, b) {\n  return a + b;\n}"),
      ).toBe("javascript");
    });

    it("returns high confidence for anchored standalone SVG, LaTeX, and Mermaid documents", () => {
      expect(
        detectLanguageFromContentDetailed(
          '<svg xmlns="http://www.w3.org/2000/svg"/>',
        ),
      ).toEqual({ language: "svg", confidence: "high" });

      expect(
        detectLanguageFromContentDetailed(
          '<?xml version="1.0"?><svg viewBox="0 0 10 10"><circle r="5"/></svg>',
        ),
      ).toEqual({ language: "svg", confidence: "high" });

      expect(
        detectLanguageFromContentDetailed(
          'Here is a snippet <svg xmlns="http://www.w3.org/2000/svg"></svg> inside prose.',
        )?.language,
      ).not.toBe("svg");

      expect(
        detectLanguageFromContentDetailed(
          [
            "\\documentclass{article}",
            "\\begin{document}",
            "a, b, c",
            "d, e, f",
            "g, h, i",
            "\\end{document}",
          ].join("\n"),
        ),
      ).toEqual({ language: "latex", confidence: "high" });

      expect(
        detectLanguageFromContentDetailed(
          [
            "%%{init: {'theme': 'dark'}}%%",
            "%% comment line",
            "flowchart TD",
            "  A --> B",
          ].join("\n"),
        ),
      ).toEqual({ language: "mermaid", confidence: "high" });
    });

    it("guards CSV detection against short text, prose, and semicolon code statements", () => {
      expect(detectLanguageFromContent("a,b\n1,2")).toBeNull();
      expect(
        detectLanguageFromContent(
          [
            "In the morning, the sky was clear.",
            "By afternoon, the wind picked up.",
            "At night, the stars appeared.",
          ].join("\n"),
        ),
      ).toBeNull();
      expect(
        detectLanguageFromContent("a = 1;\nb = 2;\nc = 3;"),
      ).not.toBe("csv");
      expect(
        detectLanguageFromContent(
          "name\tage\tcity\nAlice\t30\tHanoi\nBob\t25\tDN",
        ),
      ).toBe("csv");
    });

    it("handles large non-JSON payloads cleanly within sample bounds", () => {
      const largeContent = "plain text line\n".repeat(20_000);
      expect(largeContent.length).toBeGreaterThan(300_000);
      expect(detectLanguageFromContentDetailed(largeContent)).toBeNull();
    });
  });

  describe("shouldSuggestLanguage", () => {
    it("allows medium-confidence suggestions on untitled/plaintext/unknown files", () => {
      expect(
        shouldSuggestLanguage({
          filename: "notes.txt",
          currentLanguage: "plaintext",
          detection: { language: "markdown", confidence: "medium" },
        }),
      ).toBe(true);
      expect(
        shouldSuggestLanguage({
          filename: "new 1",
          currentLanguage: "plaintext",
          detection: { language: "javascript", confidence: "medium" },
        }),
      ).toBe(true);
    });

    it("only overrides explicit matching extensions on high-confidence detections", () => {
      expect(
        shouldSuggestLanguage({
          filename: "README.md",
          currentLanguage: "markdown",
          detection: { language: "html", confidence: "medium" },
        }),
      ).toBe(false);
      expect(
        shouldSuggestLanguage({
          filename: "README.md",
          currentLanguage: "markdown",
          detection: { language: "json", confidence: "high" },
        }),
      ).toBe(true);
      expect(
        shouldSuggestLanguage({
          filename: "README.md",
          currentLanguage: "markdown",
          detection: { language: "html", confidence: "high" },
        }),
      ).toBe(true);
    });

    it("suppresses suggestions for image tabs and matching languages", () => {
      expect(
        shouldSuggestLanguage({
          filename: "photo.png",
          currentLanguage: "plaintext",
          previewType: "image",
          detection: { language: "json", confidence: "high" },
        }),
      ).toBe(false);
      expect(
        shouldSuggestLanguage({
          filename: "notes.md",
          currentLanguage: "markdown",
          detection: { language: "markdown", confidence: "medium" },
        }),
      ).toBe(false);
    });
  });
});
