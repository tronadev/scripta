import type React from "react";

export type InsertPickerTab = "characters" | "emoticons";

export interface InsertPickerSelection {
  value: string;
  summary: React.ReactNode;
  actions?: React.ReactNode;
  /** Optional override invoked by the shared footer Insert button (e.g., to record Recent history). */
  onInsert?: () => void;
}

export interface InsertPickerTabProps {
  isActive: boolean;
  onInsertValue: (value: string) => void;
  onSelectionChange: (selection: InsertPickerSelection | null) => void;
  onTotalCountChange: (count: number | null) => void;
}
