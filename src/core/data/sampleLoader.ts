import type { SampleLanguage } from "../constants/languages";
import type { SampleDocument } from "./samples/types";

export type SampleGroupKey = "document" | "data" | "web" | "code";

type SampleGroupLoader = () => Promise<
  Partial<Record<SampleLanguage, SampleDocument>>
>;

const SAMPLE_GROUP_BY_LANGUAGE: Record<SampleLanguage, SampleGroupKey> = {
  markdown: "document",
  latex: "document",
  plaintext: "document",
  csv: "data",
  json: "data",
  // @TODO: May support in the future (live preview)
  xml: "data",
  // @TODO: May support in the future (syntax highlighting & live preview)
  yaml: "data",
  html: "web",
  css: "web",
  svg: "web",
  mermaid: "web",
  javascript: "code",
  typescript: "code",
  python: "code",
  // @TODO: May support in the future (syntax highlighting & live preview)
  sql: "code",
};

const SAMPLE_GROUP_LOADERS: Record<SampleGroupKey, SampleGroupLoader> = {
  document: async () =>
    (await import("./samples/documentSamples")).DOCUMENT_SAMPLES,
  data: async () => (await import("./samples/dataSamples")).DATA_SAMPLES,
  web: async () => (await import("./samples/webSamples")).WEB_SAMPLES,
  code: async () => (await import("./samples/codeSamples")).CODE_SAMPLES,
};

export function getSampleGroupKey(lang: SampleLanguage): SampleGroupKey {
  return SAMPLE_GROUP_BY_LANGUAGE[lang];
}

export async function loadSampleDocument(
  lang: SampleLanguage,
): Promise<SampleDocument> {
  const groupKey = SAMPLE_GROUP_BY_LANGUAGE[lang];
  const group = await SAMPLE_GROUP_LOADERS[groupKey]();
  const sample = group[lang];
  if (!sample) {
    throw new Error(`Sample document for language "${lang}" is not defined.`);
  }
  return sample;
}
