import { expect, type Locator, type Page } from "@playwright/test"

export class ProfilePage {
  readonly page: Page
  readonly creditsProgressBar: Locator

  constructor(page: Page) {
    this.page = page
    this.creditsProgressBar = this.page.locator("text=/^\\d+ credits left out of \\d+.$/")
  }

  async navigate() {
    await this.page.goto("/profile")
  }

  async verifyCreditsDisplay() {
    await expect(this.creditsProgressBar).toBeVisible()
  }
}
