import { test, expect } from "@playwright/test";
import {
  gotoApp,
  createNewTab,
  replaceEditorText,
} from "./helpers/editor";

test.describe("Global shortcuts & Find/Replace", () => {
  test("opens Find/Replace with Ctrl+F and replaces matching text", async ({
    page,
  }) => {
    await gotoApp(page);

    await createNewTab(page);
    await replaceEditorText(page, "hello foo world\nanother foo line");

    await page.keyboard.press("ControlOrMeta+f");
    const findInput = page.getByPlaceholder("Enter text to find...");
    await expect(findInput).toBeVisible({ timeout: 5_000 });

    // Switch to Replace tab
    await page.getByRole("button", { name: /^Replace$/i }).first().click();
    await page.getByPlaceholder("Text to replace...").fill("foo");
    await page.getByPlaceholder("Replacement text...").fill("bar");
    await page.getByRole("button", { name: /^Replace All$/i }).click();

    await page.keyboard.press("Escape");
    await expect(page.locator(".cm-content").first()).toContainText(
      "hello bar world",
    );
    await expect(page.locator(".cm-content").first()).toContainText(
      "another bar line",
    );
  });
});
