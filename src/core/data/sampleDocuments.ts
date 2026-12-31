import type { SampleLanguage } from "../constants/languages";
import { CODE_SAMPLES } from "./samples/codeSamples";
import { DATA_SAMPLES } from "./samples/dataSamples";
import { DOCUMENT_SAMPLES } from "./samples/documentSamples";
import { WEB_SAMPLES } from "./samples/webSamples";
import type { SampleCompanionDocument, SampleDocument } from "./samples/types";

export type { SampleCompanionDocument, SampleDocument };

export const SAMPLE_DOCUMENTS: Record<SampleLanguage, SampleDocument> = {
  ...DOCUMENT_SAMPLES,
  ...DATA_SAMPLES,
  ...WEB_SAMPLES,
  ...CODE_SAMPLES,
};
