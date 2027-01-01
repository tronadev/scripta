import type { SupportedLanguage } from "../types/file.types";
import { getMenuLanguageDescriptors } from "../languages/languageRegistry";

export interface LanguageOption {
  id: SupportedLanguage;
  label: string;
}

export type SampleLanguage = Exclude<SupportedLanguage, "other">;

export const LANGUAGE_OPTIONS: LanguageOption[] =
  getMenuLanguageDescriptors().map(({ id, label }) => ({ id, label }));

// Only expose menu-visible languages (`showInMenu: true`) in Sample Files.
// @TODO: May support in the future — re-enable xml, yaml, sql once full highlighting & preview ship.
export const SAMPLE_LANGUAGE_OPTIONS: { id: SampleLanguage; label: string }[] =
  LANGUAGE_OPTIONS.filter(
    (opt): opt is { id: SampleLanguage; label: string } => opt.id !== "other",
  );
