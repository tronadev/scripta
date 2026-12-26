import type { SupportedLanguage } from "../types/file.types";
import { getMenuLanguageDescriptors } from "../languages/languageRegistry";

export interface LanguageOption {
  id: SupportedLanguage;
  label: string;
}

export type SampleLanguage = Exclude<SupportedLanguage, "other">;

export const LANGUAGE_OPTIONS: LanguageOption[] =
  getMenuLanguageDescriptors().map(({ id, label }) => ({ id, label }));

export const SAMPLE_LANGUAGE_OPTIONS: { id: SampleLanguage; label: string }[] =
  LANGUAGE_OPTIONS.filter(
    (opt): opt is { id: SampleLanguage; label: string } => opt.id !== "other",
  );
