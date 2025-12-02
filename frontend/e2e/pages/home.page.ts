import { type Locator, type Page } from "@playwright/test"

import { ChatComponent } from "./components/chat.component"
import { Sidebar } from "./components/sidebar.component"

export class HomePage {
  readonly page: Page
  readonly sidebar: Sidebar
  readonly chat: ChatComponent
  readonly greeting: Locator

  constructor(page: Page) {
    this.page = page
    this.sidebar = new Sidebar(page)
    this.chat = new ChatComponent(page)
    this.greeting = this.page.getByText(/Hello, how can I help you today?/i)
  }

  async navigate() {
    await this.page.goto("/")
  }

  async waitForPageLoad() {
    await this.greeting.waitFor({ state: "visible" })
  }
}
