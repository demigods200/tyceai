import { expect, type Locator, type Page } from "@playwright/test"

import { ChatComponent } from "./components/chat.component"
import { PromptDialogComponent } from "./components/prompts-dialog.component"
import { Sidebar } from "./components/sidebar.component"

export class WorkspacePage {
  readonly page: Page
  readonly sidebar: Sidebar
  readonly chat: ChatComponent
  readonly editorSwitch: Locator
  readonly chatSwitch: Locator
  readonly promptDialog: PromptDialogComponent

  constructor(page: Page) {
    this.page = page
    this.sidebar = new Sidebar(page)
    this.chat = new ChatComponent(page)
    const switchButton = this.page.getByRole("switch")
    this.editorSwitch = switchButton.locator("svg").first() // Left icon (editor)
    this.chatSwitch = switchButton.locator("svg").last() // Right icon (chat)
    this.promptDialog = new PromptDialogComponent(page)
  }

  async navigate() {
    await this.page.goto("/workspace")
    await this.waitForWorkspaceLoad()
  }

  async waitForWorkspaceLoad() {
    await this.page.waitForURL(/.*workspace.*/i)
  }

  async getCurrentMode(): Promise<"chat" | "editor" | "both"> {
    const url = this.page.url()
    return (new URL(url).searchParams.get("mode") as "chat" | "editor" | "both") || "both"
  }

  async selectEditorOnlyMode() {
    const mode = await this.getCurrentMode()
    if (mode === "chat") {
      // chat → both → editor
      await this.editorSwitch.click()
      await this.editorSwitch.click()
    } else if (mode === "both") {
      // both → editor
      await this.editorSwitch.click()
    }
    // already editor, do nothing
  }

  async selectChatOnlyMode() {
    const mode = await this.getCurrentMode()
    if (mode === "editor") {
      // editor → both → chat
      await this.chatSwitch.click()
      await this.chatSwitch.click()
    } else if (mode === "both") {
      // both → chat
      await this.chatSwitch.click()
    }
    // already chat, do nothing
  }

  async selectBothMode() {
    const mode = await this.getCurrentMode()
    if (mode === "editor") {
      // editor → both
      await this.chatSwitch.click()
    } else if (mode === "chat") {
      // chat → both
      await this.editorSwitch.click()
    }
    // already both, do nothing
  }

  async verifyWorkspaceIsVisible() {
    await expect(this.page).toHaveURL(/workspace/)
  }

  async openPromptsDialog() {
    await this.sidebar.openNewChat()
    await this.waitForWorkspaceLoad()
    await this.selectBothMode()

    await this.chat.openPrompts()
    await this.promptDialog.verifyPromptsDialogIsVisible()
  }
}
