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
  readonly applyEditsButton: Locator
  readonly documents: DocumentsComponent

  constructor(page: Page) {
    this.page = page
    this.inputArea = this.page.locator("#rich-compose")
    this.sendButton = this.page.locator("#send-button")
    this.autoApplyToggle = this.page.getByRole("switch", { name: "Auto-apply" })
    this.generateButton = this.page.locator("#generate-toggle")
    this.addButton = this.page.getByRole("button").filter({ hasText: "Add" })
    this.searchButton = this.page.locator("#search-toggle")
    this.promptsButton = this.page.getByRole("button", { name: "Prompts" })
    this.generateDropdownToggle = this.page.locator("#generate-toggle").locator("..").locator("button").last()
    this.documentsButton = this.page.getByTestId("upload-from-kb-button-in-compose-message")
    this.applyEditsButton = this.page.locator("button svg.tabler-icon-wand").locator("..")
    this.documents = new DocumentsComponent(page)
  }

  async typeMessage(message: string) {
    await this.inputArea.fill(message)
  }

  async type(text: string, waitMs: number = 1000) {
    await this.inputArea.focus()
    await this.inputArea.pressSequentially(text, { delay: 100 })
    await this.page.waitForTimeout(waitMs)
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
    await this.addButton.waitFor()
    await this.addButton.click()
  }

  async clickSearch() {
    await this.searchButton.click()
  }

  async openPrompts() {
    await this.promptsButton.click()
  }

  async openDocumentsDialog() {
    // Ensure chat area is visible and ready
    await this.inputArea.waitFor({ state: "visible" })
    await this.clickAdd()
    await this.documentsButton.click()
    await this.documents.waitForDialog()
  }

  async addDocumentToChat(documentName: string) {
    await this.openDocumentsDialog()
    await this.documents.selectDocument(documentName)
    await this.documents.confirmSelection()
    await this.verifyDocumentAttached(documentName)
  }

  async openAttachedDocument(documentName: string) {
    await this.page.getByRole("button", { name: documentName }).click()
  }

  async uploadFile(filePath: string) {
    const fileChooserPromise = this.page.waitForEvent("filechooser")

    await this.clickAdd()
    await this.page.getByRole("button", { name: "Upload" }).click()
    await this.page.getByText("From My Computer").click()

    const fileChooser = await fileChooserPromise
    await fileChooser.setFiles(filePath)

    // Wait for upload to complete
    await this.verifyAttachmentComplete(filePath)

    // Close the Add dropdown
    await this.page.keyboard.press("Escape")
  }

  async verifyAttachmentComplete(filePath: string) {
    const fileName = filePath.split(/[\\/]/).pop() || ""
    await expect(
      this.page
        .locator('[data-testid="attachment-item"]')
        .filter({ hasText: fileName })
        .locator('button[data-status="completed"]'),
    ).toBeVisible()
  }

  async verifyAttachmentNotComplete(filePath: string) {
    const fileName = filePath.split(/[\\/]/).pop() || ""
    await expect(
      this.page
        .locator('[data-testid="attachment-item"]')
        .filter({ hasText: fileName })
        .locator('button[data-status="completed"]'),
    ).not.toBeVisible()
  }

  async selectFileToUpload(filePath: string) {
    const fileChooserPromise = this.page.waitForEvent("filechooser")

    await this.clickAdd()
    await this.page.getByRole("button", { name: "Upload" }).click()
    await this.page.getByText("From My Computer").click()

    const fileChooser = await fileChooserPromise
    await fileChooser.setFiles(filePath)
  }

  async waitForResponse(timeout = 60000) {
    await this.page.getByTestId("assistant-message").first().waitFor({ state: "visible", timeout })
  }

  async waitForResponseComplete(timeout = 60000) {
    await this.waitForResponse(timeout)
    await expect(this.sendButton.locator(".tabler-icon-arrow-up")).toBeVisible({ timeout })
  }

  async getLastAssistantMessage() {
    return this.page.getByTestId("assistant-message").last()
  }

  async verifyAssistantMessageContains(textPattern: string | RegExp) {
    const message = await this.getLastAssistantMessage()
    await expect(message).toContainText(textPattern, { timeout: 45000 })
  }

  async verifyAssistantMessageNotContains(textPattern: string | RegExp) {
    const message = await this.getLastAssistantMessage()
    await expect(message).not.toContainText(textPattern)
  }

  async verifyDocumentEdited(documentName: string) {
    // Verify at least one "Edited" notification appeared for the document
    await expect(
      this.page
        .getByText(/^Edited/i)
        .filter({ hasText: documentName })
        .first(),
    ).toBeVisible({ timeout: 45000 })
  }

  async verifyDocumentCreated() {
    await expect(this.page.getByText("Created New Document.tc")).toBeVisible({ timeout: 75000 })
  }

  async verifyDocumentCreating() {
    await expect(this.page.getByText("Creating New Document.tc")).toBeVisible({ timeout: 10000 })
  }

  async applyEdits() {
    await this.applyEditsButton.last().click()
  }

  async verifySearchingInFolder(folderName: string) {
    await expect(this.page.getByText(`Searching in ${folderName}`)).toBeVisible()
  }

  async clickReference(referenceNumber: string) {
    const lastMessage = await this.getLastAssistantMessage()
    await lastMessage.getByRole("link", { name: referenceNumber }).first().click()
  }

  async selectDocumentFromMentionDropdown(documentName: string) {
    await this.page.getByRole("button", { name: documentName }).click()
  }

  async verifyDocumentAttached(documentName: string) {
    await expect(this.page.getByRole("button", { name: documentName, exact: true }).first()).toBeVisible()
  }

  async getAttachedDocuments(): Promise<string[]> {
    // Get all document mentions in the compose area
    const mentions = this.page.locator("#rich-compose .mention")
    const count = await mentions.count()
    const documentNames: string[] = []

    for (let i = 0; i < count; i++) {
      const label = await mentions.nth(i).getAttribute("data-label")
      if (label) {
        documentNames.push(label)
      }
    }

    return documentNames
  }

  async verifyAttachedDocumentCount(expectedCount: number) {
    const attachedDocs = await this.getAttachedDocuments()
    expect(attachedDocs.length).toBe(expectedCount)
  }

  async verifyDocumentClickableInMessage(documentName: string) {
    const documentButton = this.page.getByRole("button", { name: documentName })
    await expect(documentButton).toBeVisible()
    await expect(documentButton).toBeEnabled()
  }

  async editLastMessage() {
    await this.page.getByTestId("edit-message-button").last().click()
    await this.inputArea.waitFor({ state: "visible" })
  }

  async stopGeneration() {
    await this.sendButton.click()
  }

  async waitForGenerationStopped() {
    await expect(this.sendButton.locator(".tabler-icon-arrow-up")).toBeVisible()
  }

  // Polls all chat textbox elements during streaming/editing and asserts that
  // the combined text content eventually contains the expected pattern.
  async verifyChatEditContentContains(textPattern: string | RegExp, timeout = 15000) {
    await expect
      .poll(
        async () => {
          const texts = await this.page.locator('[role="textbox"]').allTextContents()
          return texts.join(" ")
        },
        { timeout },
      )
      .toMatch(textPattern)
  }

  // Get the count of user messages in the conversation
  async getUserMessageCount(): Promise<number> {
    const userMessages = this.page.getByTestId("user-message")
    return await userMessages.count()
  }

  // Get the count of assistant messages in the conversation
  async getAssistantMessageCount(): Promise<number> {
    const assistantMessages = this.page.getByTestId("assistant-message")
    return await assistantMessages.count()
  }

  // Get the total message count (user + assistant)
  async getTotalMessageCount(): Promise<number> {
    const userCount = await this.getUserMessageCount()
    const assistantCount = await this.getAssistantMessageCount()
    return userCount + assistantCount
  }

  // Verify that the conversation has at least a certain number of exchanges
  async verifyMinimumConversationLength(minExchanges: number) {
    const userCount = await this.getUserMessageCount()
    expect(userCount).toBeGreaterThanOrEqual(minExchanges)
    const assistantCount = await this.getAssistantMessageCount()
    expect(assistantCount).toBeGreaterThanOrEqual(minExchanges)
  }

  // Get the text of a specific user message by index (0-based)
  async getUserMessageText(index: number): Promise<string> {
    const userMessages = this.page.getByTestId("user-message")
    const count = await userMessages.count()
    if (index >= count) {
      throw new Error(`User message index ${index} out of range (total: ${count})`)
    }
    return (await userMessages.nth(index).textContent()) || ""
  }

  // Get the text of a specific assistant message by index (0-based)
  async getAssistantMessageText(index: number): Promise<string> {
    const assistantMessages = this.page.getByTestId("assistant-message")
    const count = await assistantMessages.count()
    if (index >= count) {
      throw new Error(`Assistant message index ${index} out of range (total: ${count})`)
    }
    return (await assistantMessages.nth(index).textContent()) || ""
  }

  // Verify a specific user message contains expected text
  async verifyUserMessageContains(index: number, textPattern: string | RegExp) {
    const userMessages = this.page.getByTestId("user-message")
    await expect(userMessages.nth(index)).toContainText(textPattern)
  }

  // Verify a specific assistant message contains expected text
  async verifyAssistantMessageByIndexContains(index: number, textPattern: string | RegExp) {
    const assistantMessages = this.page.getByTestId("assistant-message")
    await expect(assistantMessages.nth(index)).toContainText(textPattern)
  }

  // Scroll to top of conversation
  async scrollToTop() {
    await this.page.evaluate(() => {
      const chatContainer = document.querySelector('[data-testid="chat-messages"]')
      if (chatContainer) {
        chatContainer.scrollTop = 0
      }
    })
  }

  // Scroll to bottom of conversation
  async scrollToBottom() {
    await this.page.evaluate(() => {
      const chatContainer = document.querySelector('[data-testid="chat-messages"]')
      if (chatContainer) {
        chatContainer.scrollTop = chatContainer.scrollHeight
      }
    })
  }

  // Clear input area
  async clearInput() {
    await this.inputArea.clear()
  }

  async verifyChatMode() {
    await expect(this.page).toHaveURL(/mode=chat/)
    await this.verifyComposeMessageContainerIsVisible()
  }

  async verifyComposeMessageContainerIsVisible() {
    await expect(this.inputArea).toBeVisible()
    await expect(this.sendButton).toBeVisible()
    await expect(this.generateButton).toBeVisible()
    await expect(this.addButton).toBeVisible()
    await expect(this.searchButton).toBeVisible()
    await expect(this.promptsButton).toBeVisible()
  }

  async verifyPromptInsertedInChat(promptComposeMessage: string) {
    await expect(this.inputArea).toContainText(promptComposeMessage)
  }

  async verifyAttachmentWarningMessage(text: string) {
    await expect(this.page.locator('[data-type="error"]').getByText(text)).toBeVisible({ timeout: 10000 })
  }
}
