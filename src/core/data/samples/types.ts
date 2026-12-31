import type { SupportedLanguage, TabGroupColor } from "../../types/file.types";

export interface SampleCompanionDocument {
  filename: string;
  content: string;
  language: SupportedLanguage;
}

export interface SampleDocument {
  filename: string;
  content: string;
  /** Optional TabGroup metadata created automatically when opening this sample. */
  group?: {
    name: string;
    color: TabGroupColor;
    companions: SampleCompanionDocument[];
  };
}
