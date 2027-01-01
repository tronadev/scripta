import { describe, it, expect } from "vitest";
import {
  LANGUAGE_REGISTRY,
  getMenuLanguageDescriptors,
  resolveLanguageByExtension,
} from "../languageRegistry";

describe("languageRegistry", () => {
  it("resolves known extensions and images accurately", () => {
    expect(resolveLanguageByExtension("md")).toEqual({
      language: "markdown",
      previewType: "markdown",
    });
    expect(resolveLanguageByExtension("TEX")).toEqual({
      language: "latex",
      previewType: "latex",
    });
    expect(resolveLanguageByExtension("png")).toEqual({
      language: "plaintext",
      previewType: "image",
    });
    expect(resolveLanguageByExtension("unknownext")).toEqual({
      language: "other",
      previewType: "none",
    });
  });

  it("exposes menu languages and valid default extensions for all descriptors", () => {
    const menu = getMenuLanguageDescriptors();
    expect(menu.some((d) => d.id === "markdown")).toBe(true);
    expect(menu.some((d) => d.id === "xml")).toBe(false);

    for (const descriptor of Object.values(LANGUAGE_REGISTRY)) {
      expect(descriptor.defaultExtension.length).toBeGreaterThan(0);
    }
  });
});
