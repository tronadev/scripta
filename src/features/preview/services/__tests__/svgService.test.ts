import { describe, expect, it } from "vitest";
import {
  formatSvgMarkup,
  minifySvgMarkup,
  parseSvgDimensions,
  validateAndSanitizeSvg,
} from "../svgService";

describe("svgService", () => {
  describe("parseSvgDimensions", () => {
    it("reads explicit pixel width and height", () => {
      const doc = new DOMParser().parseFromString(
        '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180"></svg>',
        "image/svg+xml",
      );
      expect(parseSvgDimensions(doc.documentElement)).toEqual({
        width: 320,
        height: 180,
        viewBox: "0 0 320 180",
      });
    });

    it("ignores percentage width/height and falls back to viewBox", () => {
      const doc = new DOMParser().parseFromString(
        '<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="0 0 800 400"></svg>',
        "image/svg+xml",
      );
      expect(parseSvgDimensions(doc.documentElement)).toEqual({
        width: 800,
        height: 400,
        viewBox: "0 0 800 400",
      });
    });

    it("returns null dimensions when neither valid attrs nor viewBox exist", () => {
      const doc = new DOMParser().parseFromString(
        '<svg xmlns="http://www.w3.org/2000/svg"></svg>',
        "image/svg+xml",
      );
      expect(parseSvgDimensions(doc.documentElement)).toEqual({
        width: null,
        height: null,
        viewBox: null,
      });
    });
  });

  describe("validateAndSanitizeSvg", () => {
    it("returns sanitized SVG and accurate metadata for valid markup", () => {
      const raw = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 60" width="120" height="60">
        <script>alert(1)</script>
        <rect width="120" height="60" fill="#10b981" />
        <text x="10" y="30">Hi</text>
      </svg>`;

      const res = validateAndSanitizeSvg(raw);
      expect(res.ok).toBe(true);
      if (!res.ok) return;

      expect(res.cleanSvg).not.toContain("<script");
      expect(res.cleanSvg).toContain("<rect");
      expect(res.metadata.width).toBe(120);
      expect(res.metadata.height).toBe(60);
      expect(res.metadata.viewBox).toBe("0 0 120 60");
      expect(res.metadata.elementCount).toBe(4);
      expect(res.metadata.byteSize).toBeGreaterThan(0);
    });

    it("rejects malformed XML with error details", () => {
      const res = validateAndSanitizeSvg(
        `<svg xmlns="http://www.w3.org/2000/svg">\n  <rect width="10"\n</svg>`,
      );
      expect(res.ok).toBe(false);
      if (res.ok) return;
      expect(res.error.message.length).toBeGreaterThan(0);
    });

    it("rejects non-svg root elements", () => {
      const res = validateAndSanitizeSvg(`<div>hello</div>`);
      expect(res.ok).toBe(false);
      if (res.ok) return;
      expect(res.error.message).toContain("<svg>");
      expect(res.error.line).toBe(1);
    });
  });

  describe("formatSvgMarkup", () => {
    it("pretty-prints compact SVG and preserves inline text nodes", () => {
      const compact =
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 50"><rect width="100" height="50"/><text x="10" y="25">Hello SVG</text></svg>';
      const formatted = formatSvgMarkup(compact, 2);
      expect(formatted).not.toBeNull();
      expect(formatted).toContain(
        '  <rect width="100" height="50" />\n  <text x="10" y="25">Hello SVG</text>',
      );
    });

    it("returns null on invalid XML", () => {
      expect(formatSvgMarkup("<svg><rect></svg>")).toBeNull();
    });
  });

  describe("minifySvgMarkup", () => {
    it("removes comments, metadata, editor attrs, and inter-tag whitespace while keeping text", () => {
      const verbose = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" inkscape:version="1.3" viewBox="0 0 100 50">
        <!-- header comment -->
        <metadata><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"/></metadata>
        <rect width="100" height="50" sodipodi:nodetypes="ccc" xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd" />
        <text x="10" y="25">  Keep   Spaces  </text>
      </svg>`;

      const minified = minifySvgMarkup(verbose);
      expect(minified).not.toBeNull();
      expect(minified).not.toContain("<!--");
      expect(minified).not.toContain("<metadata");
      expect(minified).not.toContain("inkscape:");
      expect(minified).not.toContain("sodipodi:");
      expect(minified).not.toContain("\n");
      expect(minified).toContain("<text x=\"10\" y=\"25\">Keep Spaces</text>");
    });

    it("returns null on invalid XML", () => {
      expect(minifySvgMarkup("<svg><unclosed")).toBeNull();
    });
  });
});
