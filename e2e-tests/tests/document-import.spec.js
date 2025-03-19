import { test, expect } from '@playwright/test';
import path from 'path';
import fs from 'fs';

test('import DOCX document and render in editor', async ({ page }) => {
  // Navigate to the editor page
  await page.goto('/chat-editor?isChatVisible=false');

  // Wait for the editor to load
  await page.waitForSelector('.ProseMirror', { state: 'visible', timeout: 10000 });

  // Click on the File menu
  await page.click('text=File');

  // Click on the Import submenu
  await page.click('text=Import');

  // Prepare file for upload
  const filePath = path.join(__dirname, '../fixtures/simple_Word_document.docx');

  // Ensure the file exists
  expect(fs.existsSync(filePath)).toBeTruthy();

  // Set up file input handling
  const fileChooserPromise = page.waitForEvent('filechooser');

  // Click on the Microsoft Word option
  await page.click('text=Microsoft Word (.docx)');

  // Get the file chooser and set the file
  const fileChooser = await fileChooserPromise;
  await fileChooser.setFiles(filePath);

  // Wait for the document to be imported and rendered
  await page.waitForTimeout(3000);

  // Verify that the editor contains content after import
  const editorContent = await page.locator('.ProseMirror').textContent();
  expect(editorContent.length).toBeGreaterThan(0);

  // Check that no error messages are displayed
  const errorMessages = await page.locator('text=Error').count();
  expect(errorMessages).toBe(0);

  // Take a screenshot of the rendered document
  await page.screenshot({ path: 'document-import-result.png' });
});
