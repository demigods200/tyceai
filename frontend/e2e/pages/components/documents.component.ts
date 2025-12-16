import { type Locator, type Page } from "@playwright/test"

export class DocumentsComponent {
  readonly page: Page
  readonly dialog: Locator
  readonly searchInput: Locator
  readonly selectButton: Locator
  readonly selectFoldersButton: Locator
  readonly closeButton: Locator

  constructor(page: Page) {
    this.page = page
    this.dialog = this.page.getByRole("dialog", { name: "Documents" })
    this.searchInput = this.dialog.getByPlaceholder("Search a file or folder")
    this.selectButton = this.dialog.getByRole("button", { name: "Select" })
    this.selectFoldersButton = this.page.getByRole("button", { name: "Select Folders" })
    this.closeButton = this.dialog.getByRole("button", { name: "Close" })
  }

  async openFolder(folderName: string) {
    await this.page.getByText(folderName).dblclick()
    return this
  }

  async selectFolder(folderName: string) {
    await this.page.getByText(folderName, { exact: true }).click()
    return this
  }

  async confirmFolderSelection() {
    await this.selectFoldersButton.click()
  }

  async selectDocument(documentName: string) {
    const documentLocator = this.dialog.getByText(new RegExp(documentName))
    await documentLocator.waitFor({ state: "visible", timeout: 10000 })
    await documentLocator.click()
    return this
  }

  async confirmSelection() {
    await this.selectButton.click()
  }

  async close() {
    await this.closeButton.click()
  }

  async waitForDialog() {
    await this.dialog.waitFor({ state: "visible" })
  }

  async search(query: string) {
    await this.searchInput.fill(query)
  }
}
