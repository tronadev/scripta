import { test, expect } from "@playwright/test";
import {
  gotoApp,
  createNewTab,
  replaceEditorText,
  getEditorText,
  openMenuItem,
} from "./helpers/editor";

test.describe("Side-by-side 2-pane Split Editor", () => {
  test("opens two panes, edits pane 2, swaps panes, resizes, and closes split view", async ({
    page,
  }) => {
    await gotoApp(page);

    // Prepare two distinct tabs
    await createNewTab(page);
    await replaceEditorText(page, "ALPHA_PANE_CONTENT");

    await createNewTab(page);
    await replaceEditorText(page, "BETA_PANE_CONTENT");

    // Open Split Editor via View -> Panel Layout -> Split Editor (Side by Side)
    await openMenuItem(
      page,
      "View",
      "Panel Layout",
      /Split Editor \(Side by Side\)/i,
    );

    await expect(page.locator(".cm-content")).toHaveCount(2);

    const rightSelect = page.getByLabel("Select file for right editor pane");
    await expect(rightSelect).toBeVisible();

    const alphaOptionValue = await rightSelect
      .locator("option")
      .filter({ hasText: /^new 3\b/ })
      .first()
      .getAttribute("value");
    expect(alphaOptionValue).toBeTruthy();
    if (alphaOptionValue) {
      await rightSelect.selectOption(alphaOptionValue);
    }

    const beforeLeft = await getEditorText(page, 0);
    const beforeRight = await getEditorText(page, 1);
    expect(beforeLeft).not.toBe(beforeRight);

    // Append text in Pane 2
    await page.locator(".cm-content").nth(1).click();
    await page.keyboard.press("ControlOrMeta+End");
    await page.keyboard.insertText(" _EDITED_P2");
    await expect(page.locator(".cm-content").nth(1)).toContainText("_EDITED_P2");

    // Swap panes
    await page.getByTitle("Swap left and right panes").click();
    await expect(page.locator(".cm-content").nth(0)).toContainText("_EDITED_P2");

    // Resize divider slightly to the right
    const resizer = page.getByTitle("Drag to resize split editor");
    const box = await resizer.boundingBox();
    expect(box).not.toBeNull();
    if (box) {
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(
        box.x + box.width / 2 + 120,
        box.y + box.height / 2,
      );
      await page.mouse.up();
    }

    // Close split editor -> back to single pane
    await page.getByTitle("Close split editor pane").click();
    await expect(page.locator(".cm-content")).toHaveCount(1);
  });
});
