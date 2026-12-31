import type { SampleLanguage } from "../../../core/constants/languages";
import type { SampleDocument } from "../../../core/data/samples/types";
import { loadSampleDocument } from "../../../core/data/sampleLoader";
import { dialog } from "../../../shared/dialog/dialogStore";
import { useEditorStore } from "../store";

export interface OpenSampleDeps {
  loadSample?: (lang: SampleLanguage) => Promise<SampleDocument>;
  createTab?: (
    name: string,
    content: string,
    lang: SampleLanguage,
  ) => void;
  onError?: (error: unknown, lang: SampleLanguage) => void | Promise<void>;
}

const defaultReportError = async (
  error: unknown,
  lang: SampleLanguage,
): Promise<void> => {
  console.error(`Failed to load sample document for "${lang}":`, error);
  await dialog.alert({
    title: "Failed to Open Sample",
    message: `Could not load the "${lang}" sample file. If the app was recently updated, please refresh the page and try again.`,
  });
};

export async function openSampleDocument(
  lang: SampleLanguage,
  deps: OpenSampleDeps = {},
): Promise<boolean> {
  const load = deps.loadSample ?? loadSampleDocument;
  const createTab = deps.createTab ?? useEditorStore.getState().createTab;
  const onError = deps.onError ?? defaultReportError;

  try {
    const sample = await load(lang);
    createTab(sample.filename, sample.content, lang);
    return true;
  } catch (error) {
    await onError(error, lang);
    return false;
  }
}
