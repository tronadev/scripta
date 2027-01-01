import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { InsertCharacterModal } from "../InsertCharacterModal";
import { resetEmoticonsCacheForTests } from "../../../../core/data/emoticons";
import type { EmoticonCatalogFile } from "../../../../core/data/emoticons";
import { resetSpecialCharactersCacheForTests } from "../../../../core/data/specialCharacters";

const MOCK_EMOTICONS: EmoticonCatalogFile = {
  version: 1,
  total: 4,
  sources: [
    { name: "kaomoji-collection", url: "https://example.com", license: "MIT" },
    { name: "asciilib", url: "https://example.com", license: "MIT" },
  ],
  groups: [
    {
      name: "Lenny & Memes",
      items: [["( ͡° ͜ʖ ͡°)", "Lenny Face", ["lenny", "smirk"]]],
    },
    {
      name: "Shrug & Confused",
      items: [["¯\\_(ツ)_/¯", "Shrug", ["shrug", "idk"]]],
    },
    {
      name: "Cute Animals",
      items: [
        ["(=^･ω･^=)", "Cat", ["cat", "neko"]],
        ["ʕ•ᴥ•ʔ", "Bear", ["bear"]],
      ],
    },
  ],
};

describe("EmoticonsTab (via InsertCharacterModal)", () => {
  const originalFetch = globalThis.fetch;
  const originalClipboard = navigator.clipboard;

  beforeEach(() => {
    localStorage.clear();
    resetEmoticonsCacheForTests();
    resetSpecialCharactersCacheForTests();
    globalThis.fetch = vi.fn().mockImplementation((url: string) => {
      if (url.includes("emoticons.json")) {
        return Promise.resolve({
          ok: true,
          json: async () => MOCK_EMOTICONS,
        });
      }
      return Promise.resolve({
        ok: true,
        json: async () => [{ name: "Punctuation", items: [["2010", "HYPHEN"]] }],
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

  it("loads emoticons, filters via query and quick chips, and inserts via footer button recording Recent", async () => {
    const onInsert = vi.fn();
    const onClose = vi.fn();

    render(
      <InsertCharacterModal
        isOpen={true}
        initialTab="emoticons"
        onClose={onClose}
        onInsert={onInsert}
      />,
    );

    const grid = await screen.findByTestId("emoticon-grid");
    expect(within(grid).getByText("( ͡° ͜ʖ ͡°)")).toBeInTheDocument();
    expect(screen.getByTestId("insert-emoticon-filter-count")).toHaveTextContent(
      "Showing 4 of 4",
    );

    // Search by tag
    const searchInput = screen.getByLabelText("Search emoticons");
    fireEvent.change(searchInput, { target: { value: "shrug" } });
    expect(screen.getByTestId("insert-emoticon-filter-count")).toHaveTextContent(
      "Showing 1 of 4",
    );

    // Enable Keep open and insert via footer button -> records Recent
    fireEvent.click(screen.getByLabelText("Keep open"));
    fireEvent.click(screen.getByRole("button", { name: /Insert \(Enter\)/i }));
    expect(onInsert).toHaveBeenCalledWith("¯\\_(ツ)_/¯");
    expect(onClose).not.toHaveBeenCalled();

    // Recent chip appears and contains the inserted emoticon
    fireEvent.change(searchInput, { target: { value: "" } });
    const recentChip = screen.getByRole("tab", { name: /Recent/i });
    fireEvent.click(recentChip);
    const recentGrid = screen.getByTestId("emoticon-grid");
    expect(within(recentGrid).getByText("¯\\_(ツ)_/¯")).toBeInTheDocument();
  });

  it("toggles favorites via footer star button and copies emoticon", async () => {
    render(
      <InsertCharacterModal
        isOpen={true}
        initialTab="emoticons"
        onClose={vi.fn()}
        onInsert={vi.fn()}
      />,
    );

    await screen.findByTestId("emoticon-grid");

    // Favorite selected item (Lenny Face)
    fireEvent.click(await screen.findByLabelText("Add to Favorites"));
    const favChip = screen.getByRole("tab", { name: /Favorites/i });
    fireEvent.click(favChip);
    expect(
      within(screen.getByTestId("emoticon-grid")).getByText("( ͡° ͜ʖ ͡°)"),
    ).toBeInTheDocument();

    // Copy selected emoticon
    fireEvent.click(screen.getByLabelText("Copy selected emoticon"));
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith("( ͡° ͜ʖ ͡°)");
  });
});
