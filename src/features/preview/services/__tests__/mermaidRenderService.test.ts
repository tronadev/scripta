import { describe, expect, it } from "vitest";
import {
  buildMermaidCacheKey,
  buildMermaidInitConfig,
  extractMermaidErrorLine,
  isMermaidDarkSurface,
  resolveMermaidErrorTarget,
  resolveMermaidTheme,
} from "../mermaidRenderService";

describe("mermaidRenderService", () => {
  it("resolves explicit and auto Mermaid themes", () => {
    expect(resolveMermaidTheme("forest", "light")).toBe("forest");
    expect(resolveMermaidTheme("auto", "dark")).toBe("dark");
    expect(resolveMermaidTheme("auto", "light")).toBe("default");
    expect(isMermaidDarkSurface("auto", "dark")).toBe(true);
    expect(isMermaidDarkSurface("auto", "light")).toBe(false);
    expect(isMermaidDarkSurface("forest", "dark")).toBe(false);
  });

  it("enforces strict security, suppressErrorRendering, and maps curve to dagre vs elk", () => {
    const cfg = buildMermaidInitConfig(
      { theme: "auto", look: "handDrawn", flowchartCurve: "linear" },
      "light",
    );
    expect(cfg.securityLevel).toBe("strict");
    expect(cfg.suppressErrorRendering).toBe(true);
    expect(cfg.theme).toBe("default");
    expect(cfg.look).toBe("handDrawn");
    expect(cfg.layout).toBe("dagre");
    expect(cfg.flowchart.curve).toBe("linear");

    const elkCfg = buildMermaidInitConfig(
      { theme: "dark", look: "classic", flowchartCurve: "rounded" },
      "dark",
    );
    expect(elkCfg.layout).toBe("elk");
    expect(elkCfg.flowchart.curve).toBe("rounded");
  });

  it("extracts 1-based line numbers and offsets for embedded Markdown blocks", () => {
    expect(extractMermaidErrorLine("Parse error on line 4:\nA -->")).toBe(4);
    expect(extractMermaidErrorLine("Lexical error on line 12. Unrecognized")).toBe(
      12,
    );
    expect(extractMermaidErrorLine("Unknown diagram type")).toBeNull();

    const standalone = resolveMermaidErrorTarget(
      new Error("Parse error on line 3"),
      0,
    );
    expect(standalone.relativeLine).toBe(3);
    expect(standalone.documentLine).toBe(3);

    const embedded = resolveMermaidErrorTarget(
      new Error("Parse error on line 2"),
      10,
    );
    expect(embedded.relativeLine).toBe(2);
    expect(embedded.documentLine).toBe(12);
  });

  it("builds distinct cache keys for theme, look, and curve changes", () => {
    const base = buildMermaidCacheKey(
      "flowchart TD\nA-->B",
      { theme: "auto", look: "classic", flowchartCurve: "basis" },
      "dark",
    );
    const handDrawn = buildMermaidCacheKey(
      "flowchart TD\nA-->B",
      { theme: "auto", look: "handDrawn", flowchartCurve: "basis" },
      "dark",
    );
    const linear = buildMermaidCacheKey(
      "flowchart TD\nA-->B",
      { theme: "auto", look: "classic", flowchartCurve: "linear" },
      "dark",
    );
    expect(base).not.toBe(handDrawn);
    expect(base).not.toBe(linear);
  });
});
