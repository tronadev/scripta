import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { InsertCharacterModal } from "../InsertCharacterModal";
import {
  hydrateCharacterCatalog,
  resetSpecialCharactersCacheForTests,
} from "../../../../core/data/specialCharacters";
import type { CompactCharacterGroup } from "../../../../core/data/specialCharacters";

import { resetEmoticonsCacheForTests } from "../../../../core/data/emoticons";

const MOCK_GROUPS: CompactCharacterGroup[] = [
  {
    name: "Punctuation",
    items: [
      ["2010", "HYPHEN"],
      ["2013", "EN DASH"],
      ["2014", "EM DASH"],
    ],
  },
  {
    name: "Whitespace & Separators",
    items: [["00A0", "No-Break Space", "&nbsp;", "[NBSP]"]],
  },
];

describe("InsertCharacterModal", () => {
  const originalFetch = globalThis.fetch;
  const originalClipboard = navigator.clipboard;

  beforeEach(() => {
    resetSpecialCharactersCacheForTests();
    resetEmoticonsCacheForTests();
    globalThis.fetch = vi.fn().mockImplementation((url: string) => {
      if (url.includes("emoticons.json")) {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            version: 1,
            total: 1,
            sources: [],
            groups: [
              {
                name: "Lenny & Memes",
                items: [["( ͡° ͜ʖ ͡°)", "Lenny Face", ["lenny"]]],
              },
            ],
          }),
        });
      }
      return Promise.resolve({
        ok: true,
        json: async () => MOCK_GROUPS,
      });
    }) as unknown as typeof fetch;
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
    });
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: originalClipboard,
    });
    vi.restoreAllMocks();
  });

  it("renders literal HTML entity placeholder, hides redundant Category column on single filter, and displays named entities", async () => {
    const onInsert = vi.fn();
    const onClose = vi.fn();

    render(
      <InsertCharacterModal isOpen={true} onClose={onClose} onInsert={onInsert} />,
    );

    const searchInput = await screen.findByPlaceholderText(
      "Search by Unicode (U+200B), description, HTML (&#8203;)...",
    );
    expect(searchInput).toBeInTheDocument();

    // First category ("Punctuation") is selected by default -> Category column hidden
    await waitFor(() => {
      expect(screen.getByText("Em Dash")).toBeInTheDocument();
    });
    expect(
      screen.queryByRole("columnheader", { name: "Category" }),
    ).not.toBeInTheDocument();

    // Filtered count badge is visible
    expect(screen.getByTestId("insert-char-filter-count")).toHaveTextContent(
      "Showing 3 of 4",
    );

    // Header badge formats total count with comma when large (unit sanity with small mock)
    expect(screen.getByText("4 Characters")).toBeInTheDocument();

    // Named HTML entity shown with numeric fallback
    expect(screen.getByText("&mdash;")).toBeInTheDocument();
    expect(screen.getByText("&#8212;")).toBeInTheDocument();

    // Proportional font used for default glyph preview
    const emDashGlyph = screen.getByText("\u2014");
    expect(emDashGlyph.className).toContain("font-sans");

    // Distinct copy tooltips
    expect(
      screen.getByTitle("Copy HTML code (&mdash;)"),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Copy character Em Dash")).toBeInTheDocument();
  });

  it("shows Category column when filtering All Categories and supports named entity search", async () => {
    render(
      <InsertCharacterModal isOpen={true} onClose={vi.fn()} onInsert={vi.fn()} />,
    );

    await screen.findByText("Em Dash");

    // Switch filter dropdown to All Categories
    fireEvent.click(screen.getByRole("button", { name: /Punctuation/i }));
    fireEvent.click(screen.getByText("All Categories"));

    expect(
      screen.getByRole("columnheader", { name: "Category" }),
    ).toBeInTheDocument();
    expect(screen.getByTestId("insert-char-filter-count")).toHaveTextContent(
      "Showing 4 of 4",
    );

    // Custom placeholder [NBSP] stays monospace
    const nbspPreview = screen.getByText("[NBSP]");
    expect(nbspPreview.className).toContain("font-mono");

    // Search by named entity finds U+2014
    const input = screen.getByLabelText("Search special characters");
    fireEvent.change(input, { target: { value: "&mdash;" } });

    expect(screen.getByTestId("insert-char-filter-count")).toHaveTextContent(
      "Showing 1 of 4",
    );
    const table = within(screen.getByRole("table"));
    expect(table.getByText("Em Dash")).toBeInTheDocument();
    expect(table.queryByText("Hyphen")).not.toBeInTheDocument();
  });

  it("supports Keep open toggle on insert and displays copy feedback", async () => {
    const onInsert = vi.fn();
    const onClose = vi.fn();
    const expectedChar = hydrateCharacterCatalog(MOCK_GROUPS).items[0].char;

    render(
      <InsertCharacterModal isOpen={true} onClose={onClose} onInsert={onInsert} />,
    );

    await screen.findByRole("table");
    const table = within(screen.getByRole("table"));
    expect(table.getByText("Hyphen")).toBeInTheDocument();

    // Copy character button uses distinct tooltip, copies character, and shows Check icon
    const copyCharBtn = screen.getByLabelText("Copy character Hyphen");
    fireEvent.click(copyCharBtn);
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(expectedChar);
    expect(copyCharBtn.querySelector("svg.lucide-check")).toBeInTheDocument();

    // Enable Keep open -> Insert keeps modal open
    fireEvent.click(screen.getByLabelText("Keep open"));
    fireEvent.click(screen.getByRole("button", { name: /Insert \(Enter\)/i }));
    expect(onInsert).toHaveBeenCalledWith(expectedChar);
    expect(onClose).not.toHaveBeenCalled();

    // Disable Keep open -> Insert closes modal
    fireEvent.click(screen.getByLabelText("Keep open"));
    fireEvent.click(screen.getByRole("button", { name: /Insert \(Enter\)/i }));
    expect(onInsert).toHaveBeenCalledTimes(2);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("switches lazily between Characters and Emoticons tabs via SegmentedControl", async () => {
    render(
      <InsertCharacterModal isOpen={true} onClose={vi.fn()} onInsert={vi.fn()} />,
    );

    await screen.findByRole("table");
    expect(globalThis.fetch).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("radio", { name: "Emoticons" }));
    const grid = await screen.findByTestId("emoticon-grid");
    expect(grid).toBeInTheDocument();
    expect(await screen.findByText("1 Emoticon")).toBeInTheDocument();
    expect(globalThis.fetch).toHaveBeenCalledTimes(2);
  });
});
