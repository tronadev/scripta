import { test, expect } from "@playwright/test";
import {
  gotoApp,
  createNewTab,
  replaceEditorText,
  getEditorText,
} from "./helpers/editor";

test.describe("Session persistence via IndexedDB", () => {
  test("restores newly created tab and typed content after page reload", async ({
    page,
  }) => {
    await gotoApp(page);

    const uniqueText = "Persist Check 2026 - Hello IndexedDB";
    await createNewTab(page);
    await replaceEditorText(page, uniqueText);

    await expect(page.locator(".cm-content").first()).toContainText(uniqueText);

    // Wait for the debounced 1s IndexedDB auto-save to flush
    await page.waitForTimeout(1600);

    await page.reload();
    await expect(page.locator(".cm-content").first()).toBeVisible({
      timeout: 15_000,
    });

    const restored = await getEditorText(page, 0);
    expect(restored).toContain(uniqueText);
  });
});
