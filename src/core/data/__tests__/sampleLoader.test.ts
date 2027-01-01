import { describe, it, expect } from "vitest";
import { SAMPLE_LANGUAGE_OPTIONS } from "../../constants/languages";
import { SAMPLE_DOCUMENTS } from "../sampleDocuments";
import { getSampleGroupKey, loadSampleDocument } from "../sampleLoader";

describe("sampleLoader", () => {
  it("exposes only supported menu languages in SAMPLE_LANGUAGE_OPTIONS while keeping all 15 samples loadable", () => {
    const optionIds = SAMPLE_LANGUAGE_OPTIONS.map((o) => o.id).sort();
    const docKeys = Object.keys(SAMPLE_DOCUMENTS).sort();

    expect(optionIds).toHaveLength(12);
    expect(optionIds).not.toEqual(expect.arrayContaining(["xml", "yaml", "sql"]));
    expect(docKeys).toHaveLength(15);
    expect(docKeys).toEqual(expect.arrayContaining(optionIds));
    expect(docKeys).toEqual(expect.arrayContaining(["xml", "yaml", "sql"]));
  });

  it("maps every sample language to the expected lazy chunk group", () => {
    expect(getSampleGroupKey("markdown")).toBe("document");
    expect(getSampleGroupKey("latex")).toBe("document");
    expect(getSampleGroupKey("plaintext")).toBe("document");

    expect(getSampleGroupKey("csv")).toBe("data");
    expect(getSampleGroupKey("json")).toBe("data");
    expect(getSampleGroupKey("xml")).toBe("data");
    expect(getSampleGroupKey("yaml")).toBe("data");

    expect(getSampleGroupKey("html")).toBe("web");
    expect(getSampleGroupKey("css")).toBe("web");
    expect(getSampleGroupKey("svg")).toBe("web");
    expect(getSampleGroupKey("mermaid")).toBe("web");

    expect(getSampleGroupKey("javascript")).toBe("code");
    expect(getSampleGroupKey("typescript")).toBe("code");
    expect(getSampleGroupKey("python")).toBe("code");
    expect(getSampleGroupKey("sql")).toBe("code");
  });

  it("loads non-empty filename and content for every sample language", async () => {
    for (const opt of SAMPLE_LANGUAGE_OPTIONS) {
      const sample = await loadSampleDocument(opt.id);
      expect(sample.filename.length).toBeGreaterThan(0);
      expect(sample.content.length).toBeGreaterThan(0);
      expect(sample).toEqual(SAMPLE_DOCUMENTS[opt.id]);
    }
  });
});
