import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React, { useState } from "react";

vi.mock("../../../../core/utils/idbStorage", () => ({
  saveSessionTabs: vi.fn().mockResolvedValue(undefined),
  loadSessionTabs: vi.fn().mockResolvedValue(null),
  saveSettings: vi.fn().mockResolvedValue(undefined),
  loadSettings: vi.fn().mockResolvedValue(null),
}));

import { CsvAdapter } from "../CsvAdapter";
import { useEditorStore } from "../../../tabs/store";
import { usePreviewSessionStore } from "../../store/previewSessionStore";
import {
  DEFAULT_SETTINGS,
  useSettingsStore,
} from "../../../settings/store/settingsStore";
import type { FileTab } from "../../../../core/types/file.types";

function makeCsvTab(id: string, name: string, content: string): FileTab {
  return {
    id,
    name,
    content,
    savedContent: content,
    language: "csv",
    isModified: false,
    encoding: "UTF-8",
    lineEnding: "LF",
    previewType: "csv",
  };
}

function renderCsvWithHeader(tab: FileTab) {
  const Harness: React.FC = () => {
    const [headerActions, setHeaderActions] = useState<React.ReactNode>(null);
    return (
      <div>
        <div data-testid="header-actions">{headerActions}</div>
        <CsvAdapter tab={tab} setHeaderActions={setHeaderActions} />
      </div>
    );
  };
  return render(<Harness />);
}

describe("CsvAdapter", () => {
  beforeEach(() => {
    usePreviewSessionStore.setState({ sessions: {} });
    useSettingsStore.setState({ settings: { ...DEFAULT_SETTINGS } });
  });

  it("renders empty state when CSV content is blank", () => {
    renderCsvWithHeader(makeCsvTab("csv-empty", "empty.csv", "   "));

    expect(screen.getByText("Empty CSV / TSV Document")).toBeInTheDocument();
    expect(screen.getByTestId("header-actions")).toBeEmptyDOMElement();
  });

  it("renders delimiter badge and built-in semantic highlighting without Decoration controls", () => {
    const content = [
      "id,name,score,active",
      "1,Alice,96.5,true",
      "2,Diana,94.2,false",
    ].join("\n");

    renderCsvWithHeader(makeCsvTab("csv-1", "team.csv", content));

    expect(screen.getByText("CSV")).toBeInTheDocument();
    expect(screen.queryByText("Decoration")).toBeNull();
    expect(screen.getByText("96.5")).toHaveClass("tabular-nums");
    expect(screen.getByText("true")).toHaveClass("font-semibold");
    expect(screen.getByText("false")).toHaveClass("font-semibold");
  });

  it("commits inline edits as clean RFC 4180 CSV without decoration tags", async () => {
    const user = userEvent.setup();
    const content = ["id,name,score", "1,Alice,96.5"].join("\n");
    const tab = makeCsvTab("csv-edit", "team.csv", content);

    useEditorStore.setState({ tabs: [tab], activeTabId: tab.id });
    renderCsvWithHeader(tab);

    await user.dblClick(screen.getByText("Alice"));
    const input = screen.getByDisplayValue("Alice");
    await user.clear(input);
    await user.type(input, "Alicia{Enter}");

    const updated = useEditorStore.getState().tabs[0].content;
    expect(updated).toBe("id,name,score\r\n1,Alicia,96.5");
    expect(updated).not.toContain("scripta.csv.decoration");
  });

  it("reacts to csvSemanticHighlight and tableDefaultRowNumbers settings", () => {
    const content = [
      "id,name,score,active",
      "1,Alice,96.5,true",
      "2,Diana,94.2,false",
    ].join("\n");

    useSettingsStore.setState((s) => ({
      settings: {
        ...s.settings,
        csvSemanticHighlight: false,
        tableDefaultRowNumbers: false,
      },
    }));

    renderCsvWithHeader(makeCsvTab("csv-settings", "team.csv", content));

    expect(screen.queryByRole("columnheader", { name: "#" })).toBeNull();
    expect(screen.getByText("96.5")).not.toHaveClass("tabular-nums");
    expect(screen.getByText("true")).not.toHaveClass("font-semibold");
  });
});
