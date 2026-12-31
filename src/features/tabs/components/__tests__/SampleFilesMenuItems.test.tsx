import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SAMPLE_LANGUAGE_OPTIONS } from "../../../../core/constants/languages";
import { DropdownMenu } from "../../../../shared/components/DropdownMenu";
import { SampleFilesMenuItems } from "../SampleFilesMenuItems";
import * as sampleService from "../../services/sampleService";

function renderSampleMenu(onSelectSample?: (lang: string) => void) {
  return render(
    <DropdownMenu trigger={<span>Sample Files</span>}>
      <SampleFilesMenuItems onSelectSample={onSelectSample} />
    </DropdownMenu>,
  );
}

describe("SampleFilesMenuItems", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    Object.defineProperty(window, "innerWidth", {
      value: 1440,
      writable: true,
      configurable: true,
    });
  });

  it("renders all 15 sample language options including xml, yaml, and sql", async () => {
    const user = userEvent.setup();
    renderSampleMenu();

    await user.click(screen.getByRole("button", { name: "Sample Files" }));

    for (const opt of SAMPLE_LANGUAGE_OPTIONS) {
      expect(
        screen.getByRole("menuitem", { name: opt.label }),
      ).toBeInTheDocument();
    }
    expect(screen.getByRole("menuitem", { name: "XML" })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "YAML" })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "SQL" })).toBeInTheDocument();
  });

  it("invokes onSelectSample only after openSampleDocument resolves true", async () => {
    const user = userEvent.setup();
    let resolveOpen!: (value: boolean) => void;
    const openSpy = vi
      .spyOn(sampleService, "openSampleDocument")
      .mockImplementation(
        () =>
          new Promise<boolean>((resolve) => {
            resolveOpen = resolve;
          }),
      );
    const onSelectSample = vi.fn();

    renderSampleMenu(onSelectSample);
    await user.click(screen.getByRole("button", { name: "Sample Files" }));
    await user.click(screen.getByRole("menuitem", { name: "SQL" }));

    expect(openSpy).toHaveBeenCalledWith("sql");
    expect(onSelectSample).not.toHaveBeenCalled();

    resolveOpen(true);
    await waitFor(() => {
      expect(onSelectSample).toHaveBeenCalledWith("sql");
    });
  });

  it("does not invoke onSelectSample when openSampleDocument fails", async () => {
    const user = userEvent.setup();
    vi.spyOn(sampleService, "openSampleDocument").mockResolvedValue(false);
    const onSelectSample = vi.fn();

    renderSampleMenu(onSelectSample);
    await user.click(screen.getByRole("button", { name: "Sample Files" }));
    await user.click(screen.getByRole("menuitem", { name: "XML" }));

    await waitFor(() => {
      expect(sampleService.openSampleDocument).toHaveBeenCalledWith("xml");
    });
    expect(onSelectSample).not.toHaveBeenCalled();
  });
});
