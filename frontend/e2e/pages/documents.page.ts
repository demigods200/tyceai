import { expect, type Locator, type Page } from "@playwright/test"

import { generateUniqueSuffix } from "../utils/unique"
import { Sidebar } from "./components/sidebar.component"

export class DocumentsPage {
  readonly page: Page
  readonly uploadButton: Locator
  readonly uploadFileInput: Locator
  readonly uploadFolderInput: Locator
  readonly uploadedProgressBar: Locator
  readonly sidebar: Sidebar

  constructor(page: Page) {
    this.page = page
    this.uploadButton = this.page.getByRole("button", { name: "Upload" })
    this.uploadFileInput = this.page.getByTestId("upload-file")
    this.uploadFolderInput = this.page.getByTestId("upload-folder")
    this.uploadedProgressBar = this.page.locator("text=/Uploaded \\d+ items?/")
    this.sidebar = new Sidebar(page)
  }

  async navigate() {
    await this.page.getByRole("button", { name: "Documents" }).click()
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

  async verifyUploadProgressCompleted(itemsCount: number) {
    await expect(this.uploadedProgressBar).toBeVisible()
    const uploadText = `Uploaded ${itemsCount} item${itemsCount > 1 ? "s" : ""}`
    await expect(this.page.getByText(new RegExp(uploadText))).toBeVisible()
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
      if (fileName.includes(".docx")) {
        fileName = fileName.replace(/\.[^/.]+$/, ".tc")
      }
      await expect(this.page.getByRole("listitem").filter({ hasText: fileName }).first()).toBeVisible()
    }
  }
}
