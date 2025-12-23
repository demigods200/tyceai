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
  readonly docxFileInput: Locator
  readonly tabs: Locator
  readonly closeTabButton: Locator
  readonly closeOtherTabsButton: Locator
  readonly closeAllButton: Locator
  readonly fileMenuButton: Locator
  readonly importMenuItem: Locator
  readonly downloadMenuItem: Locator
  readonly importDocxInput: Locator
  readonly exportDocxMenuItem: Locator

  constructor(page: Page) {
    this.page = page
    this.editor = page.getByTestId("editor")
    this.acceptAllButton = page.getByTestId("edit-tool-accept-all")
    this.fileNameInput = page.getByTestId("file-name-input")
    this.addNewTabButton = this.page.getByTestId("new-tab")
    this.currentTab = this.page.locator('[data-testid="tab"][aria-selected="true"]')
    this.renameTabButton = this.page.getByRole("menuitem", { name: "Rename" })
    this.loadingPanel = this.page.getByText("Loading Document...")
    this.docxFileInput = this.page.locator('input[type="file"][accept=".docx"]')
    this.tabs = this.page.locator('[data-testid="tab"]')
    this.closeTabButton = this.page.getByRole("menuitem", { name: /^Close$/ })
    this.closeOtherTabsButton = this.page.getByRole("menuitem", { name: /^Close Other Tabs$/ })
    this.closeAllButton = this.page.getByRole("menuitem", { name: /^Close All$/ })
    this.fileMenuButton = this.page.getByRole("menuitem", { name: "File" })
    this.importMenuItem = this.page.getByRole("menuitem", { name: "Import" })
    this.downloadMenuItem = this.page.getByRole("menuitem", { name: "Download" })
    this.importDocxInput = this.page
      .getByRole("menuitem", { name: "Choose File Microsoft Word (." })
      .locator('input[type="file"]')
    this.exportDocxMenuItem = this.page.getByRole("menuitem", { name: "Microsoft Word (.docx)" })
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
  }

  async verifyCurrentActiveTabByName(expectedTabName: string) {
    await this.waitForPageLoad()
    // extension .tc will be added by default
    await expect(this.currentTab.filter({ hasText: expectedTabName + ".tc" })).toBeVisible()
  }

  async verifyCurrentTabContains(text: string | RegExp) {
    await this.waitForPageLoad()
    await expect(this.currentTab).toContainText(text)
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

  async clickFileMenu() {
    await this.page.getByRole("menubar").getByText("File").click()
  }

  async clickImportButton() {
    await this.page.getByRole("menuitem", { name: /import/i }).click()
  }

  async chooseImportDocxOption() {
    await this.page.getByRole("menuitem", { name: /Microsoft Word/ }).click()
  }

  async verifyNumberOfOpenedTab(numberTabs: number) {
    const tabCount = await this.tabs.count()
    expect(tabCount).toBe(numberTabs)
  }

  async verifyNoOpenedTab() {
    await expect(this.tabs).not.toBeVisible()
  }

  async closeTab() {
    await this.currentTab.click({ button: "right" })
    await this.closeTabButton.click()
  }

  async closeOtherTabs() {
    await this.currentTab.click({ button: "right" })
    await this.closeOtherTabsButton.click()
  }

  async closeAll() {
    await this.currentTab.click({ button: "right" })
    await this.closeAllButton.click()
  }

  async importFileFromMenu(filePath: string) {
    await this.fileMenuButton.click()
    await this.importMenuItem.click()
    await this.importDocxInput.setInputFiles(filePath)
  }

  async exportFileFromMenu() {
    const downloadPromise = this.page.waitForEvent("download")
    await this.fileMenuButton.click()
    await this.downloadMenuItem.click()
    await this.exportDocxMenuItem.click()
    return await downloadPromise
  }

  // Needed for visual validation of editor, because fullPage snapshots are not working good with our editor
  async takeAndAssertScrollingScreenshots(screenshotBaseName: string, numberOfScreenshots = 20) {
    await this.page.waitForTimeout(3000)

    const documentEditor = this.page.locator("#tiptap-editor .ProseMirror")
    await documentEditor.click()

    for (let i = 1; i <= numberOfScreenshots; i++) {
      // Soft assertion to continue test even if one of the screenshots is different - to get all screenshots in one run
      await expect.soft(this.page).toHaveScreenshot(`${screenshotBaseName}-${i}.png`, {
        timeout: 10000,
        maxDiffPixelRatio: 0.03, // Increased to 3% to account for font rendering differences across environments
      })

      await this.page.keyboard.press("PageDown")
      await this.page.waitForTimeout(800)
    }
  }
}
