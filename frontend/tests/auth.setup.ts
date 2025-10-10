import path from "path"
import { fileURLToPath } from "url"
import { test as setup } from "@playwright/test"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const authFile = path.join(__dirname, "../playwright/.auth/user.json")

if (!process.env.TEST_USER_PASSWORD) {
  throw Error("You need to setup password for test@tyce.ai in `TEST_USER_PASSWORD` environment variables")
}

setup("Login", async ({ page }) => {
  await page.goto("/signin")
  await page.getByRole("textbox", { name: "Email" }).click()
  await page.getByRole("textbox", { name: "Email" }).fill("test@tyce.ai")
  await page.getByRole("textbox", { name: "Password" }).click()
  await page.getByRole("textbox", { name: "Password" }).fill(process.env.TEST_USER_PASSWORD as string)
  await page.getByRole("button", { name: "Sign in", exact: true }).click()

  // Wait for successful redirect to home page
  await page.waitForURL("/", { timeout: 5000 })
  await page.waitForLoadState("networkidle")

  await page.context().storageState({ path: authFile })
})
