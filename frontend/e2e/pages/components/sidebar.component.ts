import { type Locator, type Page } from "@playwright/test"

export class Sidebar {
  readonly page: Page
  readonly newButton: Locator
  readonly newChatButton: Locator
  readonly newDocumentButton: Locator
  readonly workspaceButton: Locator
  readonly documentsButton: Locator

  constructor(page: Page) {
    this.page = page
    this.newButton = this.page.getByTestId("new-button-in-sidebar")
    this.newChatButton = this.page.getByTestId("new-chat-button-in-sidebar")
    this.newDocumentButton = this.page.getByTestId("new-document-button-in-sidebar")
    this.workspaceButton = this.page.getByRole("img", { name: "Workspace" })
    this.documentsButton = this.page.getByRole("button", { name: "Documents" })
  }

  async clickNew() {
    await this.newButton.click()
  }

  async openNewChat() {
    await this.clickNew()
    await this.newChatButton.waitFor()
    await this.newChatButton.click()
  }

  async openNewDocument() {
    await this.clickNew()
    await this.newDocumentButton.click()
  }

  async navigateToWorkspace() {
    await this.workspaceButton.click()
  }

  async navigateToDocuments() {
    await this.documentsButton.click()
  }
}
