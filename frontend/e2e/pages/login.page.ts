import { type Locator, type Page } from "@playwright/test"

export class LoginPage {
  /* Define locators */
  readonly page: Page
  readonly emailInput: Locator
  readonly passwordInput: Locator
  readonly signInButton: Locator

  /* Init locators using constructor */
  constructor(page: Page) {
    this.page = page
    this.emailInput = this.page.getByRole("textbox", { name: "Email" })
    this.passwordInput = this.page.getByRole("textbox", { name: "Password" })
    this.signInButton = this.page.getByRole("button", { name: "Sign in", exact: true })
  }

  async navigate() {
    await this.page.goto("/signin")
  }

  async fillEmail(email: string) {
    await this.emailInput.fill(email)
  }

  async fillPassword(password: string) {
    await this.passwordInput.fill(password)
  }

  async clickSignIn() {
    await this.signInButton.click()
  }

  async login(email: string, password: string) {
    await this.navigate()
    await this.fillEmail(email)
    await this.fillPassword(password)
    await this.clickSignIn()
  }

  async waitForSuccessfulLogin() {
    await this.page.getByText(/Hello, how can I help you today?/i).waitFor({ state: "visible" })
  }
}
