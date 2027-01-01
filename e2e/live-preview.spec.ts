import { test, expect } from "@playwright/test";
import {
  gotoApp,
  createNewTab,
  replaceEditorText,
  openMenuItem,
} from "./helpers/editor";

test.describe("Live Preview rendering & XSS protection", () => {
  test("renders Markdown heading and blocks inline XSS payloads", async ({
    page,
  }) => {
    await gotoApp(page);

    await createNewTab(page);
    await openMenuItem(page, "Syntax", /Markdown/i);
    await replaceEditorText(
      page,
      [
        "# Hello Scripta E2E",
        "",
        '<img src="missing.png" onerror="window.__xssTriggered = true" alt="probe" />',
        "",
        "<script>window.__xssScript = true;</script>",
      ].join("\n"),
    );

    // Ensure split editor & preview layout is active
    await openMenuItem(
      page,
      "View",
      "Panel Layout",
      /Split Editor & Preview/i,
    );

    const preview = page.locator(".markdown-preview");
    await expect(
      preview.getByRole("heading", { level: 1, name: "Hello Scripta E2E" }),
    ).toBeVisible({ timeout: 10_000 });

    const xss = await page.evaluate(() => ({
      img: (window as unknown as Record<string, unknown>).__xssTriggered,
      script: (window as unknown as Record<string, unknown>).__xssScript,
    }));
    expect(xss.img).toBeUndefined();
    expect(xss.script).toBeUndefined();
  });

  test("renders CSV preview table without runtime errors", async ({ page }) => {
    await gotoApp(page);

    await createNewTab(page);
    await openMenuItem(page, "Syntax", /CSV/i);
    await replaceEditorText(page, "name,role\nAlice,Engineer\nBob,Designer");

    await openMenuItem(
      page,
      "View",
      "Panel Layout",
      /Split Editor & Preview/i,
    );

    const previewTable = page.getByRole("table");
    await expect(previewTable.getByText("Alice", { exact: true })).toBeVisible({
      timeout: 10_000,
    });
    await expect(previewTable.getByText("Engineer", { exact: true })).toBeVisible();
  });
});
