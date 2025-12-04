import { expect, type Locator, type Page } from "@playwright/test"

import { DocumentsComponent } from "./documents.component"

export class ChatComponent {
  readonly page: Page
  readonly inputArea: Locator
  readonly sendButton: Locator
  readonly autoApplyToggle: Locator
  readonly generateButton: Locator
  readonly addButton: Locator
  readonly searchButton: Locator
  readonly promptsButton: Locator
  readonly generateDropdownToggle: Locator
  readonly documentsButton: Locator
  readonly documents: DocumentsComponent

  constructor(page: Page) {
    this.page = page
    this.inputArea = this.page.locator("#rich-compose")
    this.sendButton = this.page.locator("#send-button")
    this.autoApplyToggle = this.page.getByRole("switch", { name: "Auto-apply" })
    this.generateButton = this.page.getByRole("button", { name: "Generate" })
    this.addButton = this.page.getByRole("button", { name: "Add" })
    this.searchButton = this.page.getByRole("button", { name: "Search" })
    this.promptsButton = this.page.getByRole("button", { name: "Prompts" })
    this.generateDropdownToggle = this.page.locator("//span[text()='Generate']/../../button").last()
    this.documentsButton = this.page.getByTestId("upload-from-kb-button-in-compose-message")
    this.documents = new DocumentsComponent(page)
  }

  async typeMessage(message: string) {
    await this.inputArea.fill(message)
  }

  async clickSend() {
    await expect(this.sendButton).toBeEnabled({ timeout: 10000 })
    await this.sendButton.click()
  }

  async sendMessage(message: string) {
    await this.typeMessage(message)
    await this.clickSend()
  }

  async toggleAutoApply(enable: boolean) {
    await this.generateDropdownToggle.click()
    await this.autoApplyToggle.waitFor({ state: "visible", timeout: 5000 })

    const isChecked = await this.autoApplyToggle.isChecked()
    if ((enable && !isChecked) || (!enable && isChecked)) {
      await this.autoApplyToggle.click()
    }

    // Close the dropdown
    await this.page.keyboard.press("Escape")
  }

  async clickGenerate() {
    await this.generateButton.click()
  }

  async clickAdd() {
    await this.addButton.click()
  }

  async clickSearch() {
    await this.searchButton.click()
  }

  async openPrompts() {
    await this.promptsButton.click()
  }

  async selectPrompt(promptName: string) {
    await this.page.getByRole("button", { name: promptName }).dblclick()
  }

  async openDocumentsDialog() {
    await this.clickAdd()
    await this.documentsButton.click()
    await this.documents.waitForDialog()
  }

  async addDocumentToChat(documentName: string) {
    await this.clickAdd()
    await this.documents.selectDocument(documentName)
    await this.documents.confirmSelection()
    await expect(this.page.getByRole("button", { name: documentName })).toBeVisible()
  }

  async openAttachedDocument(documentName: string) {
    await this.page.getByRole("button", { name: documentName }).click()
  }

  async waitForResponse() {
    // Wait for AI response to appear
    await this.page.getByTestId("assistant-message").first().waitFor({ state: "visible", timeout: 60000 })
  }

  async waitForResponseComplete() {
    // Wait for response to appear
    await this.waitForResponse()
    // Wait for streaming to complete by checking send button is enabled again
    await expect(this.sendButton).toBeEnabled({ timeout: 60000 })
  }
}
