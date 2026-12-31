import { describe, it, expect, vi } from "vitest";
import { openSampleDocument } from "../sampleService";

describe("openSampleDocument", () => {
  it("loads the sample, creates a tab, and returns true on success", async () => {
    const loadSample = vi.fn().mockResolvedValue({
      filename: "sample.md",
      content: "# Hello",
    });
    const createTab = vi.fn();
    const onError = vi.fn();

    const result = await openSampleDocument("markdown", {
      loadSample,
      createTab,
      onError,
    });

    expect(result).toBe(true);
    expect(loadSample).toHaveBeenCalledWith("markdown");
    expect(createTab).toHaveBeenCalledWith("sample.md", "# Hello", "markdown");
    expect(onError).not.toHaveBeenCalled();
  });

  it("does not create a tab and reports error when loading fails", async () => {
    const error = new Error("Chunk load failed");
    const loadSample = vi.fn().mockRejectedValue(error);
    const createTab = vi.fn();
    const onError = vi.fn();

    const result = await openSampleDocument("html", {
      loadSample,
      createTab,
      onError,
    });

    expect(result).toBe(false);
    expect(createTab).not.toHaveBeenCalled();
    expect(onError).toHaveBeenCalledWith(error, "html");
  });
});
