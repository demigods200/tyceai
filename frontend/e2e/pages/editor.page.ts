import { expect, type Locator, type Page } from "@playwright/test"

export class EditorPage {
  readonly page: Page
  readonly editor: Locator
  readonly acceptAllButton: Locator
  readonly fileNameInput: Locator
  readonly addNewTabButton: Locator
  readonly currentTab: Locator
  readonly renameTabButton: Locator
  readonly loadingPanel: Locator

  constructor(page: Page) {
    this.page = page
    this.editor = page.getByTestId("editor")
    this.acceptAllButton = page.getByTestId("edit-tool-accept-all")
    this.fileNameInput = page.getByTestId("file-name-input")
    this.addNewTabButton = this.page.getByTestId("new-tab")
    this.currentTab = this.page.locator('[data-testid="tab"][aria-selected="true"]')
    this.renameTabButton = this.page.getByRole("menuitem", { name: "Rename" })
    this.loadingPanel = this.page.getByText("Loading Document...")
  }

  async switchToTabByIndex(index: number) {
    const tabList = this.page.getByTestId("tab")
    await tabList.nth(index).click()
  }

  async switchToTabByName(tabName: string) {
    await this.page.getByRole("tab", { name: tabName }).click()
  }

  async waitForPageLoad() {
    await this.currentTab.waitFor({ state: "visible" })
    await this.loadingPanel.waitFor({ state: "hidden" })
  }

  async addNewTab() {
    await this.addNewTabButton.click()
    await this.waitForPageLoad()
  }

  async renameCurrentTab(tabName: string) {
    await this.currentTab.click({ button: "right" })
    await this.renameTabButton.click()
    await this.currentTab.locator("input").fill(tabName)
    await this.currentTab.locator("input").press("Enter")
    await expect(this.currentTab.filter({ hasText: tabName })).toBeVisible()
  }

  async verifyCurrentActiveTabByName(expectedTabName: string) {
    await this.waitForPageLoad()
    // extension .tc will be added by default
    expect(await this.currentTab.filter({ hasText: expectedTabName + ".tc" })).toBeVisible()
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
