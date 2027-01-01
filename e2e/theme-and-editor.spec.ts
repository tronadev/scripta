import { test, expect } from "@playwright/test";
import {
  gotoApp,
  createNewTab,
  replaceEditorText,
  typeInEditor,
  getEditorText,
  openMenuItem,
} from "./helpers/editor";

test.describe("Theme switching & CodeMirror dynamic compartments", () => {
  test("preserves document content and undo history across theme & zoom changes", async ({
    page,
  }) => {
    await gotoApp(page);

    await createNewTab(page);
    await replaceEditorText(page, "BASE_LINE");
    await typeInEditor(page, " UNDO_ME");
    await expect(page.locator(".cm-content").first()).toContainText(
      "BASE_LINE UNDO_ME",
    );

    // Switch Dark -> Light theme (checked option keeps menu open by default)
    await openMenuItem(page, "View", "Appearance", "Light Theme");
    await expect(page.locator("html")).toHaveClass(/light/);
    await page.keyboard.press("Escape");

    // Increase font size
    await openMenuItem(page, "View", /^Increase Font Size/i);

    // Switch back to Dark theme
    await openMenuItem(page, "View", "Appearance", "Dark Theme");
    await expect(page.locator("html")).toHaveClass(/dark/);
    await page.keyboard.press("Escape");

    // Content must still be intact
    expect(await getEditorText(page, 0)).toContain("BASE_LINE UNDO_ME");

    // Undo must still work (proving EditorView was reconfigured, not remounted)
    await page.locator(".cm-content").first().click();
    await page.keyboard.press("ControlOrMeta+z");
    await expect(page.locator(".cm-content").first()).not.toContainText(
      "UNDO_ME",
    );
    await expect(page.locator(".cm-content").first()).toContainText("BASE_LINE");
  });
});
