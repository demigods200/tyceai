import { type Locator, type Page } from "@playwright/test"

import { ChatComponent } from "./components/chat.component"
import { Sidebar } from "./components/sidebar.component"

export class WorkspacePage {
  readonly page: Page
  readonly sidebar: Sidebar
  readonly chat: ChatComponent
  readonly editorSwitch: Locator
  readonly chatSwitch: Locator

  constructor(page: Page) {
    this.page = page
    this.sidebar = new Sidebar(page)
    this.chat = new ChatComponent(page)
    // Need to revisit these:
    this.editorSwitch = this.page.locator('button[role="switch"][data-mode="editor"]')
    this.chatSwitch = this.page.locator('button[role="switch"][data-mode="chat"]')
  }

  async waitForWorkspaceLoad() {
    // Wait for workspace URL pattern
    await this.page.waitForURL(/.*workspace.*/i)
  }

  async enableEditor() {
    const isChecked = await this.editorSwitch.getAttribute("aria-checked")
    if (isChecked === "false") {
      await this.editorSwitch.click()
    }
  }

  async disableEditor() {
    const isChecked = await this.editorSwitch.getAttribute("aria-checked")
    if (isChecked === "true") {
      await this.editorSwitch.click()
    }
  }

  async enableChat() {
    const isChecked = await this.chatSwitch.getAttribute("aria-checked")
    if (isChecked === "false") {
      await this.chatSwitch.click()
    }
  }

  async disableChat() {
    const isChecked = await this.chatSwitch.getAttribute("aria-checked")
    if (isChecked === "true") {
      await this.chatSwitch.click()
    }
  }

  async selectEditorOnlyMode() {
    await this.enableEditor()
    await this.disableChat()
  }

  async selectChatOnlyMode() {
    await this.disableEditor()
    await this.enableChat()
  }

  async selectBothMode() {
    await this.enableEditor()
    await this.enableChat()
  }
}
