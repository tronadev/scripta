import type { SupportedLanguage } from "../types/file.types";
import {
  LANGUAGE_REGISTRY,
  getMenuLanguageDescriptors,
} from "../languages/languageRegistry";

export interface LanguageOption {
  id: SupportedLanguage;
  label: string;
}

export type SampleLanguage = Exclude<SupportedLanguage, "other">;

export const LANGUAGE_OPTIONS: LanguageOption[] =
  getMenuLanguageDescriptors().map(({ id, label }) => ({ id, label }));

// Includes all non-"other" registered languages so every sample is reachable.
// @TODO: May support in the future — full syntax highlighting & live preview for xml, yaml, sql.
export const SAMPLE_LANGUAGE_OPTIONS: { id: SampleLanguage; label: string }[] =
  Object.values(LANGUAGE_REGISTRY)
    .filter(
      (d): d is typeof d & { id: SampleLanguage } => d.id !== "other",
    )
    .map(({ id, label }) => ({ id, label }));
