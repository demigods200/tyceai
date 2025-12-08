import { expect, type Locator, type Page } from "@playwright/test"

export class EditorPage {
  readonly page: Page
  readonly editor: Locator
  readonly acceptAllButton: Locator
  readonly fileNameInput: Locator

  constructor(page: Page) {
    this.page = page
    this.editor = page.getByTestId("editor")
    this.acceptAllButton = page.getByTestId("edit-tool-accept-all")
    this.fileNameInput = page.getByTestId("file-name-input")
  }

  async acceptAllSuggestions() {
    await this.page.waitForTimeout(2000) // Give time for suggestions to appear
    await this.acceptAllButton.click()
  }

  async waitForEditorContent(text: string, timeout = 10000) {
    await this.editor.getByText(text).waitFor({ state: "visible", timeout })
  }

  async getEditorText() {
    return await this.editor.textContent()
  }

  async waitForDocumentContent(expectedText: string) {
    await expect(this.page.getByTestId("editor").locator("section")).toContainText(expectedText)
  }

  async verifyEditorContains(text: string | RegExp) {
    await expect(this.editor).toContainText(text)
  }

  async verifyEditorVisible() {
    await expect(this.editor).toBeVisible()
  }

  async getEditorContent() {
    return await this.editor.textContent()
  }

  async verifyContentIncreased(originalContent: string) {
    const currentContent = await this.getEditorContent()
    const originalLength = originalContent?.length || 0
    const currentLength = currentContent?.length || 0
    expect(currentLength).toBeGreaterThan(originalLength)
  }
}
