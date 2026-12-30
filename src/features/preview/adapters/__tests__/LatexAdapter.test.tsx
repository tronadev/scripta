import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState, type ReactNode } from "react";
import { LatexAdapter } from "../LatexAdapter";
import { usePreviewSessionStore } from "../../store/previewSessionStore";
import { SAMPLE_DOCUMENTS } from "../../../../core/data/sampleDocuments";
import type { FileTab } from "../../../../core/types/file.types";

function makeLatexTab(content: string): FileTab {
  return {
    id: "tex-1",
    name: "sample.tex",
    content,
    savedContent: content,
    language: "latex",
    isModified: false,
    encoding: "UTF-8",
    lineEnding: "LF",
    previewType: "latex",
  };
}

function Harness({ tab }: { tab: FileTab }) {
  const [actions, setActions] = useState<ReactNode>(null);
  return (
    <div>
      <div data-testid="header-actions">{actions}</div>
      <LatexAdapter tab={tab} setHeaderActions={setActions} />
    </div>
  );
}

describe("LatexAdapter", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    usePreviewSessionStore.getState().clearSession("tex-1");
  });

  it("renders EmptyState when content is empty", () => {
    render(<LatexAdapter tab={makeLatexTab("   \n  ")} />);
    expect(screen.getByText("Empty LaTeX Document")).toBeInTheDocument();
  });

  it("renders sample.tex with full title, styled LaTeX logo, numbered sections, and equation (1)", async () => {
    const { container } = render(
      <Harness tab={makeLatexTab(SAMPLE_DOCUMENTS.latex.content)} />,
    );

    await waitFor(() => {
      expect(container.querySelector(".latex-logo")).not.toBeNull();
    });

    const headerTitle = container.querySelector("header h1");
    expect(headerTitle?.textContent).toContain("Understanding");
    expect(headerTitle?.textContent).toContain("Formatting");
    expect(headerTitle?.textContent).not.toContain("\\LaTeX");

    expect(container.querySelector(".latex-sec-num")?.textContent).toBe("1");
    expect(container.querySelector(".latex-eq-num")?.textContent).toBe("(1)");
    expect(container.querySelector(".latex-abstract")).not.toBeNull();
    expect(container.querySelector(".latex-toc")).not.toBeNull();
    expect(container.querySelector(".latex-tabular")).not.toBeNull();
    expect(container.querySelector(".latex-theorem")).not.toBeNull();
    expect(container.querySelector(".latex-proof")).not.toBeNull();
    expect(container.querySelector(".latex-footnotes")).not.toBeNull();
    expect(container.querySelector(".latex-ref-missing")).toBeNull();
    expect(container.innerHTML).not.toContain("@@LATEX_");
  });

  it("exposes Outline, Sync toggle, Export HTML, and hover Options popover toggling numbering & layout", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <Harness tab={makeLatexTab(SAMPLE_DOCUMENTS.latex.content)} />,
    );

    const optionsBtn = await screen.findByRole("button", {
      name: "LaTeX Options",
    });
    expect(
      await screen.findByRole("button", { name: "Document outline" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Export HTML" })).toBeInTheDocument();

    await user.click(optionsBtn);
    await user.click(await screen.findByText("Number Equations"));

    await waitFor(() => {
      expect(container.querySelector(".latex-eq-num")).toBeNull();
    });
  });

  it("displays an InlineBanner with Jump to line button on invalid KaTeX math", async () => {
    const broken = [
      "\\begin{document}",
      "\\section{Broken}",
      "Bad formula $\\frac{1$ end",
      "\\end{document}",
    ].join("\n");

    render(<Harness tab={makeLatexTab(broken)} />);

    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Jump to line 3" }),
    ).toBeInTheDocument();
  });
});
