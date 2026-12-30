import { describe, expect, it } from "vitest";
import {
  resolveExportBackgroundColor,
  sanitizeSvgForExport,
  svgToBase64DataUrl,
  svgToCompactDataUri,
} from "../vectorExportService";
import { canvasBgToExportBackground } from "../../components/vectorCanvasOptions";

describe("vectorExportService", () => {
  it("maps Canvas Background options to export background modes", () => {
    expect(canvasBgToExportBackground("dots")).toBe("transparent");
    expect(canvasBgToExportBackground("checkerboard")).toBe("transparent");
    expect(canvasBgToExportBackground("light")).toBe("light");
    expect(canvasBgToExportBackground("dark")).toBe("dark");
  });

  it("resolves background colors according to mode, surface darkness, and format", () => {
    expect(resolveExportBackgroundColor("auto", true, "png")).toBe("#0f172a");
    expect(resolveExportBackgroundColor("auto", false, "png")).toBe("#ffffff");
    expect(resolveExportBackgroundColor("transparent", true, "png")).toBeUndefined();
    expect(resolveExportBackgroundColor("transparent", false, "webp")).toBeUndefined();
    // JPEG cannot be transparent and falls back to surface color
    expect(resolveExportBackgroundColor("transparent", true, "jpeg")).toBe(
      "#0f172a",
    );
    expect(resolveExportBackgroundColor("transparent", false, "jpeg")).toBe(
      "#ffffff",
    );
    expect(resolveExportBackgroundColor("dark", false, "png")).toBe("#0f172a");
    expect(resolveExportBackgroundColor("light", true, "png")).toBe("#ffffff");
  });

  it("strips external @import and <link> and resolves var(--font-sans)", () => {
    const raw = `<svg><style>@import url("https://fonts.example.com/a.css"); text { font-family: var(--font-sans); }</style><link href="https://evil.example/x.css" /><text>Hello</text></svg>`;
    const clean = sanitizeSvgForExport(raw);
    expect(clean).not.toContain("@import");
    expect(clean).not.toContain("<link");
    expect(clean).not.toContain("var(--font-sans)");
    expect(clean).toContain("<text>Hello</text>");
  });

  it("encodes Unicode and emoji SVGs safely to base64 data URLs", () => {
    const svg = `<svg><text>Xin chào 🚀 日本語</text></svg>`;
    const url = svgToBase64DataUrl(svg);
    expect(url.startsWith("data:image/svg+xml;base64,")).toBe(true);
    const decoded = new TextDecoder().decode(
      Uint8Array.from(atob(url.split(",")[1]), (c) => c.charCodeAt(0)),
    );
    expect(decoded).toBe(svg);
  });

  it("encodes compact UTF-8 SVG Data URI and ensures xmlns is present", () => {
    const uri = svgToCompactDataUri(`<svg viewBox="0 0 10 10">\n  <circle cx="5" cy="5" r="4" />\n</svg>`);
    expect(uri.startsWith("data:image/svg+xml;charset=utf-8,")).toBe(true);
    expect(uri).toContain("xmlns='http://www.w3.org/2000/svg'");
    expect(uri).not.toContain("\n");
  });
});
