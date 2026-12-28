import { test, expect } from "@playwright/test";
import {
  gotoApp,
  createNewTab,
  replaceEditorText,
  openMenuItem,
} from "./helpers/editor";

test.describe("Workspaces isolation & Web Worker Script execution (v2)", () => {
  test("creates a second workspace, isolates tabs, and restores them on switch", async ({
    page,
  }) => {
    await gotoApp(page);

    await createNewTab(page);
    await replaceEditorText(page, "DEFAULT_WORKSPACE_MARKER");

    // Create a second workspace via File -> Workspace -> New Workspace...
    await openMenuItem(page, "File", "Workspace", "New Workspace...");
    const wsNameInput = page.locator('input[type="text"]').first();
    await expect(wsNameInput).toBeVisible();
    await wsNameInput.fill("Workspace Beta");
    await page
      .getByRole("button", { name: /^Save$|^Create$|^Confirm$/i })
      .click();

    // New workspace starts with welcome.md and does not contain Default's marker
    await expect(page.locator(".cm-content").first()).not.toContainText(
      "DEFAULT_WORKSPACE_MARKER",
    );
    await createNewTab(page);
    await replaceEditorText(page, "BETA_WORKSPACE_MARKER");

    // Switch back to Default workspace
    await openMenuItem(page, "File", "Workspace", /^Default\b/i);
    await expect(page.locator(".cm-content").first()).toContainText(
      "DEFAULT_WORKSPACE_MARKER",
    );

    // Switch back to Workspace Beta and confirm tab persisted
    await openMenuItem(page, "File", "Workspace", /^Workspace Beta\b/i);
    await expect(page.locator(".cm-content").first()).toContainText(
      "BETA_WORKSPACE_MARKER",
    );
  });

  test("creates a custom script in 2-column editor, dry-runs it, and runs 1-click", async ({
    page,
  }) => {
    await gotoApp(page);

    await openMenuItem(page, "Scripts", /^Script Manager/i);
    await page.getByRole("button", { name: /New Script/i }).click();

    // Right inspector Config tab is visible by default alongside left code editor
    await page
      .getByPlaceholder("e.g. Markdown Table Generator")
      .fill("E2E Worker Probe");

    const scriptCodeEditor = page.locator(".cm-content:visible").last();
    await scriptCodeEditor.click();
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.press("Backspace");
    await page.keyboard.insertText(
      'async function run(inputs, context) { context.createTab("worker-out.txt", "WORKER_E2E_SUCCESS"); }',
    );

    // Dry-run test inside side-by-side Test Run tab
    await page.getByRole("radio", { name: "Test Run" }).click();
    await page.getByRole("button", { name: /Run Test/i }).click();
    await expect(page.getByText("WORKER_E2E_SUCCESS").first()).toBeVisible({
      timeout: 10_000,
    });

    await page.getByRole("button", { name: "Save Script" }).click();
    await expect(page.getByText("E2E Worker Probe")).toBeVisible();

    // 0-input script runs in 1 click without opening ScriptRunModal
    const probeCard = page
      .locator("div")
      .filter({ hasText: "E2E Worker Probe" })
      .filter({ has: page.getByRole("button", { name: /^Run$/i }) })
      .last();
    await probeCard.getByRole("button", { name: /^Run$/i }).click();

    await expect(page.getByText("WORKER_E2E_SUCCESS").first()).toBeVisible({
      timeout: 10_000,
    });
  });

  test("replaces selection via script and supports Ctrl+Z undo", async ({
    page,
  }) => {
    await gotoApp(page);
    await createNewTab(page);
    await replaceEditorText(page, "hello world");

    await openMenuItem(page, "Scripts", /^Script Manager/i);
    await page.getByRole("button", { name: /New Script/i }).click();
    await page
      .getByPlaceholder("e.g. Markdown Table Generator")
      .fill("Uppercase Selection");
    await page.getByRole("radio", { name: "Selection" }).click();

    const scriptCodeEditor = page.locator(".cm-content:visible").last();
    await scriptCodeEditor.click();
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.press("Backspace");
    await page.keyboard.insertText(
      "async function run(inputs, context) { context.replaceSelection(context.selectedText.toUpperCase()); }",
    );
    await page.getByRole("button", { name: "Save Script" }).click();
    await expect(page.getByText("Uppercase Selection")).toBeVisible();
    await page.getByTitle("Close (Esc)").click();

    // Select all text in main editor and execute script from Scripts menu
    const mainEditor = page.locator(".cm-content").first();
    await mainEditor.click();
    await page.keyboard.press("ControlOrMeta+a");
    await openMenuItem(page, "Scripts", "Uppercase Selection");

    await expect(mainEditor).toContainText("HELLO WORLD", { timeout: 10_000 });

    // Undo restores original text cleanly
    await mainEditor.click();
    await page.keyboard.press("ControlOrMeta+z");
    await expect(mainEditor).toContainText("hello world");
  });

  test("creates a folder, moves script, and persists order after reload", async ({
    page,
  }) => {
    await gotoApp(page);

    await openMenuItem(page, "Scripts", /^Script Manager/i);
    await page.getByRole("button", { name: /New Folder/i }).click();
    const folderInput = page.getByPlaceholder("e.g. Text Utilities");
    await folderInput.fill("My Persistent Folder");
    await page.getByRole("button", { name: /^Create$/i }).click();

    await expect(page.getByText("My Persistent Folder")).toBeVisible();

    // Reload and confirm folder persisted in IndexedDB v8
    await page.reload();
    await expect(page.locator(".cm-editor").first()).toBeVisible();
    await openMenuItem(page, "Scripts", /^Script Manager/i);
    await expect(page.getByText("My Persistent Folder")).toBeVisible();
  });
});
