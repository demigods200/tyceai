import { type Locator, type Page } from "@playwright/test"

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

  constructor(page: Page) {
    this.page = page
    this.inputArea = this.page.getByRole("paragraph")
    this.sendButton = this.page.locator("#send-button")
    this.autoApplyToggle = this.page.getByRole("switch", { name: "Auto-apply" })
    this.generateButton = this.page.getByRole("button", { name: "Generate" })
    this.addButton = this.page.getByRole("button", { name: "Add" })
    this.searchButton = this.page.getByRole("button", { name: "Search" })
    this.promptsButton = this.page.getByRole("button", { name: "Prompts" })
    this.generateDropdownToggle = this.page.locator("//span[text()='Generate']/../../button").last()
  }

  async typeMessage(message: string) {
    await this.inputArea.fill(message)
  }

  async clickSend() {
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

  async waitForResponse() {
    // Wait for AI response to appear
    await this.page.locator('[data-role="assistant"]').first().waitFor({ state: "visible", timeout: 30000 })
  }
}
