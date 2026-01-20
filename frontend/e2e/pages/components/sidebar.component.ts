import { expect, type Locator, type Page } from "@playwright/test"

export class Sidebar {
  readonly page: Page
  readonly newButton: Locator
  readonly newChatButton: Locator
  readonly newDocumentButton: Locator
  readonly workspaceButton: Locator
  readonly documentsButton: Locator
  readonly sidebarMain: Locator
  readonly recentDocuments: Locator
  readonly recentChats: Locator
  readonly recentDocumentsItem: Locator
  readonly recentChatsItem: Locator

  constructor(page: Page) {
    this.page = page
    this.newButton = this.page.getByTestId("new-button-in-sidebar")
    this.newChatButton = this.page.getByTestId("new-chat-button-in-sidebar")
    this.newDocumentButton = this.page.getByTestId("new-document-button-in-sidebar")
    this.workspaceButton = this.page.getByRole("img", { name: "Workspace" })
    this.documentsButton = this.page.getByRole("button", { name: "Documents" })
    this.sidebarMain = this.page.locator('[data-variant="sidebar"]').or(this.page.getByTestId("sidebar"))
    this.recentDocumentsItem = this.page.getByTestId("recent-documents-item")
    this.recentChatsItem = this.page.getByTestId("recent-chats-item")
    this.recentDocuments = this.page.getByText("Recent Documents", { exact: true })
    this.recentChats = this.page.getByText("Recent Chats", { exact: true })
  }

  async clickNew() {
    await this.newButton.click()
  }

  async openNewChat() {
    await this.clickNew()
    await this.newChatButton.waitFor({ state: "visible", timeout: 10000 })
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

  async verifyRecentChatsSectionIsVisible() {
    await expect(this.recentChats).toBeVisible()
    await expect(this.recentChatsItem.first()).toBeVisible()
  }

  async verifyRecentDocumentsSectionIsVisible() {
    await expect(this.recentDocuments).toBeVisible()
    await expect(this.recentDocumentsItem.first()).toBeVisible()
  }

  async chooseRecentChat(index: number = 0) {
    await this.recentChatsItem.nth(index).click()
  }
}
