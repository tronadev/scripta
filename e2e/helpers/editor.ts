import { expect, type Page } from "@playwright/test";

/**
 * Navigates to Scripta and waits until the CodeMirror editor surface is interactive.
 */
export async function gotoApp(page: Page): Promise<void> {
  await page.goto("/");
  await expect(page.locator(".cm-content").first()).toBeVisible({
    timeout: 15_000,
  });
}

/**
 * Replaces the content of the CodeMirror editor at `paneIndex`.
 */
export async function replaceEditorText(
  page: Page,
  text: string,
  paneIndex = 0,
): Promise<void> {
  const editor = page.locator(".cm-content").nth(paneIndex);
  await editor.click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.press("Backspace");
  if (text.length > 0) {
    await page.keyboard.insertText(text);
  }
}

/**
 * Appends text at the end of the CodeMirror editor at `paneIndex`.
 */
export async function typeInEditor(
  page: Page,
  text: string,
  paneIndex = 0,
): Promise<void> {
  const editor = page.locator(".cm-content").nth(paneIndex);
  await editor.click();
  await page.keyboard.press("ControlOrMeta+End");
  await page.keyboard.insertText(text);
}

/**
 * Returns the normalized innerText of the CodeMirror editor at `paneIndex`.
 */
export async function getEditorText(page: Page, paneIndex = 0): Promise<string> {
  return (await page.locator(".cm-content").nth(paneIndex).innerText()).trim();
}

/**
 * Creates a new tab using the global Alt+N shortcut.
 */
export async function createNewTab(page: Page): Promise<void> {
  await page.locator('button[title^="New Tab"]').click();
}

/**
 * Opens a top-level menu item and walks through nested hover submenus before clicking the leaf item.
 */
export async function openMenuItem(
  page: Page,
  topMenu: string,
  ...path: Array<string | RegExp>
): Promise<void> {
  await page.getByRole("button", { name: topMenu, exact: true }).click();
  for (let i = 0; i < path.length; i += 1) {
    const label = path[i];
    const isLast = i === path.length - 1;
    const item =
      typeof label === "string"
        ? page.getByRole("menuitem", { name: label, exact: true }).first()
        : page.getByRole("menuitem", { name: label }).first();
    if (isLast) {
      await item.click();
    } else {
      await item.hover();
    }
  }
}
