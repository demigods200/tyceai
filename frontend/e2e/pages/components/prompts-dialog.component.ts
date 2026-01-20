import { expect, type Locator, type Page } from "@playwright/test"

export class PromptDialogComponent {
  readonly page: Page
  readonly self: Locator
  readonly promptNameInput: Locator
  readonly promptComposeMessageInput: Locator
  readonly saveButton: Locator
  readonly searchPromptInput: Locator
  readonly newPromptButton: Locator
  readonly deletePromptButton: Locator
  readonly editPromptButton: Locator

  constructor(page: Page) {
    this.page = page
    this.self = this.page.getByRole("dialog").filter({ hasText: "Prompts" })
    this.promptNameInput = this.page
      .locator('input[data-testid="prompt-name-input"]')
      .or(this.page.locator('input[placeholder="Prompt Name"]'))
    this.promptComposeMessageInput = this.page.locator('textarea[id="compose-message-textarea"]')
    this.saveButton = this.page.getByRole("button", { name: "Save" })
    this.searchPromptInput = this.page.locator('input[placeholder="Search prompts"]')
    this.newPromptButton = this.page.getByRole("button", { name: "New Prompt", exact: true })
    this.deletePromptButton = this.page.getByRole("menuitem", { name: "Delete" })
    this.editPromptButton = this.page.getByRole("menuitem", { name: "Edit" })
  }

  async clickNewButtonInPromptsDialog() {
    await this.self.getByRole("button", { name: "New" }).click()
  }

  async clickNewPromptOption() {
    await this.newPromptButton.click()
  }

  async fillPromptName(promptName: string) {
    await this.promptNameInput.fill(promptName)
  }

  async fillPromptComposeMessage(description: string) {
    await this.promptComposeMessageInput.fill(description)
  }

  async clickSavePromptButton() {
    await this.saveButton.click()
  }

  async verifyPromptsDialogIsVisible() {
    await expect(this.self).toBeVisible()
  }

  async verifyPromptExists(promptName: string) {
    await expect(this.self.getByRole("button", { name: promptName })).toBeVisible()
  }

  async selectPrompt(promptName: string) {
    await this.page.getByRole("button", { name: promptName }).dblclick()
  }

  async selectPromptDropdown(promptName: string) {
    await this.self.getByRole("button", { name: promptName }).locator("button").click()
  }

  async clickDeletePrompt() {
    await this.deletePromptButton.click()
  }

  async clickEditPrompt() {
    await this.editPromptButton.click()
  }

  async verifyPromptComposeMessage(promptComposeMessage: string) {
    await expect(this.page.getByRole("button", { name: promptComposeMessage })).toBeVisible()
  }

  async createNewPrompt(promptName: string, promptComposeMessage: string) {
    await this.clickNewButtonInPromptsDialog()
    await this.clickNewPromptOption()
    await this.fillPromptName(promptName)
    await this.fillPromptComposeMessage(promptComposeMessage)
    await this.clickSavePromptButton()
    await this.verifyPromptsDialogIsVisible()
    await this.verifyPromptExists(promptName)
  }

  async verifyPromptNotExists(promptName: string) {
    await expect(this.self.getByRole("button", { name: promptName })).not.toBeVisible()
  }
}
