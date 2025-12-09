import path from "node:path"
import { fileURLToPath } from "node:url"
import { test as setup } from "@playwright/test"

import { LoginPage } from "../pages/login.page"

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const authFile = path.join(__dirname, "../playwright/.auth/user.json")

if (!process.env.TEST_USER_EMAIL || !process.env.TEST_USER_PASSWORD) {
  throw new Error("You need to set up TEST_USER_EMAIL and TEST_USER_PASSWORD in environment variables")
}

setup("Login", async ({ page }) => {
  const loginPage = new LoginPage(page)

  await loginPage.login(process.env.TEST_USER_EMAIL!, process.env.TEST_USER_PASSWORD!)
  await loginPage.waitForSuccessfulLogin()

  await page.context().storageState({ path: authFile })
})
