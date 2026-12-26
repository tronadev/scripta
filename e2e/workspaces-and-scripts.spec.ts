import { test, expect } from "@playwright/test";
import {
  gotoApp,
  createNewTab,
  replaceEditorText,
  openMenuItem,
} from "./helpers/editor";

test.describe("Workspaces isolation & Web Worker Script execution", () => {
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
    await page.getByRole("button", { name: /^Save$|^Create$|^Confirm$/i }).click();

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

  test("creates a custom script and executes it in a Web Worker", async ({
    page,
  }) => {
    await gotoApp(page);

    await openMenuItem(page, "Scripts", /^Script Manager/i);
    await page.getByRole("button", { name: /\+ New Script/i }).click();

    await page
      .getByPlaceholder("e.g. Markdown Table Generator")
      .fill("E2E Worker Probe");
    await page.getByRole("button", { name: "Script Code", exact: true }).click();

    // ScriptEditor keeps inactive tabs mounted with display:none; target the visible editor
    const scriptCodeEditor = page.locator(".cm-content:visible").last();
    await scriptCodeEditor.click();
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.press("Backspace");
    await page.keyboard.insertText(
      'async function run(inputs, context) { context.createTab("worker-out.txt", "WORKER_E2E_SUCCESS"); }',
    );

    await page.getByRole("button", { name: "Save Script" }).click();
    await expect(page.getByText("E2E Worker Probe")).toBeVisible();

    // Run the newly created script via ScriptRunModal
    await page.getByRole("button", { name: /^Run$/i }).first().click();
    await page.getByRole("button", { name: "Execute Script" }).click();

    // Close run modal and verify the worker created the output tab
    await expect(page.getByText("WORKER_E2E_SUCCESS").first()).toBeVisible({
      timeout: 10_000,
    });
  });
});
