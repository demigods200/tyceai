import { expect, type Locator, type Page } from "@playwright/test"
import { INGESTION_DEFAULT_TIMEOUT, INGESTION_MEDIUM_TIMEOUT, UPLOAD_DEFAULT_TIMEOUT } from "e2e/utils/enums"

import { generateUniqueSuffix } from "../utils/unique"
import { Sidebar } from "./components/sidebar.component"

export class DocumentsPage {
  readonly page: Page
  readonly uploadButton: Locator
  readonly uploadFileInput: Locator
  readonly uploadFolderInput: Locator
  readonly uploadedProgressBar: Locator
  readonly newButton: Locator
  readonly newNameInput: Locator
  readonly newFolderButton: Locator
  readonly newDocumentButton: Locator
  readonly createButton: Locator
  readonly sidebar: Sidebar
  readonly fileListItems: Locator
  readonly fileItems: Locator
  readonly searchInput: Locator
  readonly searchButton: Locator
  readonly ingestionSpinner: Locator
  readonly ingestionRetryButton: Locator

  constructor(page: Page) {
    this.page = page
    this.uploadButton = this.page.getByRole("button", { name: "Upload" })
    this.uploadFileInput = this.page.getByTestId("upload-file")
    this.uploadFolderInput = this.page.getByTestId("upload-folder")
    this.uploadedProgressBar = this.page.locator("text=/Uploaded \\d+ items?/")
    this.newButton = this.page.getByTestId("new-file-button")
    this.newNameInput = this.page.locator('input[id="name"]')
    this.newFolderButton = this.page.getByRole("button", { name: "New Folder" })
    this.newDocumentButton = this.page.getByRole("button", { name: "New Document" })
    this.createButton = this.page.getByRole("button", { name: "Create" })
    this.sidebar = new Sidebar(page)
    this.fileListItems = this.page.locator('[role="listitem"]')
    this.fileItems = this.page.locator('[role="listitem"][aria-description]')
    this.searchInput = this.page.getByTestId("search-input")
    this.searchButton = this.page.getByTestId("search-button")
    this.ingestionSpinner = this.page.getByTestId("spinner-ingestion").or(this.page.locator(".animate-spin"))
    this.ingestionRetryButton = this.page.getByTestId("retry-ingestion")
  }

  async navigatePersonalDocuments() {
    await this.page.goto("files/personal")
  }

  async uploadFile(filePath: string) {
    await this.uploadButton.click()
    await this.uploadFileInput.setInputFiles(filePath)
  }

  async waitForFileToAppear(fileName: string) {
    // Use getByText with exact match to avoid matching files with prefixes/suffixes
    await expect(this.page.getByRole("listitem").getByText(fileName, { exact: true }).first()).toBeVisible()
  }

  async waitForNewlyUploadedFile(fileName: string) {
    // Wait for the first file with this name that shows "a few seconds ago"
    const fileItem = this.page
      .getByRole("listitem")
      .filter({ hasText: fileName })
      .filter({ hasText: /a few seconds ago/ })
      .first()

    await expect(fileItem).toBeVisible()
  }

  async closeUploadNotification() {
    const notification = this.page.getByText(/Uploaded \d+ item/)
    if (await notification.isVisible()) {
      await this.page.getByTestId("cancel-upload-progress").click()
    }
  }

  async renameFileWithUniqueSuffix(fileName: string): Promise<string> {
    const uniqueSuffix = generateUniqueSuffix()
    const baseName = fileName.replace(/\.tc$/, "")
    const uniqueName = `${baseName}_${uniqueSuffix}.tc`

    // Right-click on the file to open context menu
    const fileItem = this.page.getByRole("listitem").filter({ hasText: fileName }).first()
    await fileItem.click({ button: "right" })

    // Click Rename option
    await this.page.getByRole("menuitem", { name: "Rename" }).click()

    // Fill new name (without .tc extension)
    const renameInput = this.page.getByRole("textbox", { name: /New name/ })
    await renameInput.fill(`${baseName}_${uniqueSuffix}`)

    // Click Rename button
    await this.page.getByRole("button", { name: "Rename" }).click()

    // Wait for renamed file to appear
    await expect(this.page.getByRole("listitem").filter({ hasText: uniqueName }).first()).toBeVisible()

    return uniqueName
  }

  async uploadFolder(folderPath: string) {
    await this.uploadButton.click()
    await this.uploadFolderInput.setInputFiles(folderPath)
  }

  async verifyUploadProgressCompleted(itemsCount: number, timeout: number = UPLOAD_DEFAULT_TIMEOUT) {
    await expect(this.uploadedProgressBar).toBeVisible({ timeout })
    const uploadText = `Uploaded ${itemsCount} item${itemsCount > 1 ? "s" : ""}`
    await expect(this.page.getByText(new RegExp(uploadText))).toBeVisible({ timeout })
  }

  async verifyIngestionProgressCompletedForDocument(documentName: string, timeout: number = INGESTION_MEDIUM_TIMEOUT) {
    const fileRow = this.fileListItems.filter({ hasText: documentName })
    const spinner = fileRow.getByTestId("spinner-ingestion")
    const retryButton = fileRow.getByTestId("retry-ingestion")

    await expect(spinner).toBeVisible()
    await expect(spinner).not.toBeVisible({ timeout })
    await expect(retryButton).not.toBeVisible()
  }

  async verifyIngestionProgressCompletedForMultipleDocuments(timeout: number = INGESTION_DEFAULT_TIMEOUT) {
    await expect(this.ingestionSpinner.first()).toBeVisible()
    await expect(this.ingestionSpinner).toHaveCount(0, { timeout })
    await expect(this.ingestionRetryButton).toHaveCount(0)
  }

  async verifyIngestionProgressCompletedInFolder(testFolderName: string, timeoutForIngestion: number) {
    // Navigate into the folder
    await this.chooseDocument(testFolderName)
    await this.waitDocumentsLoaded()

    // Process all items in the current folder
    await this._verifyIngestionInCurrentFolder(timeoutForIngestion)
  }

  private async _verifyIngestionInCurrentFolder(timeoutForIngestion: number) {
    // Get all items (files and folders) in the current view
    const items = await this.getFileNames()

    for (const itemName of items) {
      // Get the item element to check if it's a folder or file
      const itemElement = this.fileListItems.filter({ hasText: itemName })

      // Check if item is a folder (folders have folder icon)
      const isFolderIcon = itemElement.locator('[class*="tabler-icon-folder"]')
      const isFolderCount = await isFolderIcon.count()
      const isFolder = isFolderCount > 0

      if (isFolder) {
        // Navigate into the subfolder
        await this.chooseDocument(itemName)
        await this.waitDocumentsLoaded()

        // Recursively process items in the subfolder
        await this._verifyIngestionInCurrentFolder(timeoutForIngestion)

        // Navigate back to parent folder
        await this.page.goBack()
        await this.waitDocumentsLoaded()
      } else {
        // For files, verify ingestion is completed
        const fileRow = this.fileListItems.filter({ hasText: itemName })
        const spinner = fileRow.getByTestId("spinner-ingestion")
        const retryButton = fileRow.getByTestId("retry-ingestion")

        await expect(spinner).not.toBeVisible({ timeout: timeoutForIngestion })
        await expect(retryButton).not.toBeVisible()
      }
    }
  }

  async verifyUploadFilesAreSkipped(skippedCount: number, unsupportedFileExtension: string[]) {
    const skippedText = `${skippedCount} file${skippedCount > 1 ? "s" : ""} skipped due to unsupported file extension: ${unsupportedFileExtension.join(", ")}`
    await expect(this.page.getByText(skippedText)).toBeVisible()
  }

  async uploadMultiFiles(filesPath: string[]) {
    await this.uploadButton.click()
    await this.uploadFileInput.setInputFiles(filesPath)
  }

  async verifyDocumentsExists(fileNames: string[]) {
    for (let fileName of fileNames) {
      fileName = this.validateDocumentFileName(fileName)
      await expect(this.page.getByRole("listitem").filter({ hasText: fileName }).first()).toBeVisible()
    }
  }

  async verifyDocumentsDoNotExist(fileNames: string[]) {
    for (let fileName of fileNames) {
      fileName = this.validateDocumentFileName(fileName)
      await expect(this.page.getByRole("listitem").filter({ hasText: fileName }).first()).not.toBeVisible()
    }
  }

  async createNewFolder() {
    await this.newButton.click()
    await this.newFolderButton.click()
  }

  async createNewDocument() {
    await this.newButton.click()
    await this.newDocumentButton.click()
  }

  async verifyNewFolderModalAppears() {
    const newFolderModal = this.page.getByRole("dialog").filter({ hasText: "New folder" })
    await expect(newFolderModal).toBeVisible()
  }

  async clickCreateButton() {
    await this.createButton.click()
  }

  async enterFolderName(folderName: string) {
    await this.newNameInput.fill(folderName)
  }

  validateDocumentFileName(fileName: string): string {
    if (fileName.endsWith(".docx")) {
      fileName = fileName.replace(/\.[^/.]+$/, ".tc")
    }
    return fileName
  }

  async verifyColumnHeaderIsVisible(columnName: string) {
    await expect(this.page.getByText(columnName, { exact: true })).toBeVisible()
  }

  async verifyColumnHeadersAreVisible(columnNames: string[]) {
    for (const columnName of columnNames) {
      await this.verifyColumnHeaderIsVisible(columnName)
    }
  }

  async verifyListOfDocumentsExist() {
    await expect(this.fileListItems).not.toHaveCount(0)
  }

  async waitDocumentsLoaded() {
    await this.fileListItems.first().waitFor({ state: "visible", timeout: 10000 })
  }

  async waitForSpecificDocument(documentName: string) {
    await this.page
      .locator(`[role="listitem"][aria-description*="${documentName}"]`)
      .waitFor({ state: "visible", timeout: 10000 })
  }

  async getFileNames(fileName?: string) {
    const items = fileName ? this.fileItems.filter({ hasText: fileName }) : this.fileItems
    await items.first().waitFor({ state: "visible", timeout: 10000 })
    const count = await items.count()
    const names: string[] = []
    for (let i = 0; i < count; i++) {
      const name = await items.nth(i).getAttribute("aria-description")
      if (name) names.push(name)
    }
    return names
  }

  async clickColumnHeader(columnName: string) {
    await this.page.getByRole("button", { name: columnName, exact: true }).click({ force: true })
    await this.page.waitForTimeout(500)
  }

  async chooseDocument(fileName: string, exact: boolean = false) {
    if (exact) {
      await this.page.getByRole("listitem").getByText(fileName, { exact: true }).first().dblclick()
    } else {
      await this.page.getByRole("listitem").filter({ hasText: fileName }).first().dblclick()
    }
  }

  async clickSearchButton() {
    await this.searchButton.click()
  }

  async fillSearchInput(query: string) {
    await this.searchInput.fill(query)
  }

  async clickDocumentOptions(documentName: string) {
    await this.page
      .getByRole("listitem")
      .filter({ hasText: documentName })
      .locator("button[data-testid='file-options']")
      .first()
      .click()
  }

  async clickDocumentOption(documentName: string, option: string) {
    await this.clickDocumentOptions(documentName)
    await this.page.getByRole("button", { name: option }).click()
  }

  async verifyDocumentOptionsAreVisible(options: string[]) {
    for (const option of options) {
      await expect(this.page.getByRole("button").filter({ hasText: option })).toBeVisible()
      await expect(this.page.getByRole("button").filter({ hasText: option })).toBeEnabled()
    }
  }

  async verifyRenameDialogIsVisible() {
    const renameDialog = this.page.getByRole("dialog").filter({ hasText: "Rename File" })
    await expect(renameDialog).toBeVisible()
  }
  async enterDocumentNameInput(documentNameInput: string) {
    await this.newNameInput.fill(documentNameInput)
  }

  async clickRenameButton() {
    await this.page.locator("button[type='submit']").filter({ hasText: "Rename" }).click()
  }

  async verifyRenameDocumentSuccessfullyToastIsVisible() {
    await expect(this.page.getByText("File renamed successfully")).toBeVisible()
  }
}
