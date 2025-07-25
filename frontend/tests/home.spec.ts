import { expect, test } from "@playwright/test"

test.describe("home", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/")
  })

  test("chat", async ({ page }) => {
    await page.locator("#rich-compose").fill("Hi")
    await page.locator("#send-button").click()
    await page.waitForURL((url) => url.pathname === "/workspace" && url.searchParams.has("chatId"))
    await expect(page.getByTestId("assistant-message")).toBeVisible()
  })

  test("draft a document", async ({ page }) => {
    await page.getByRole("button", { name: "Draft a document Create a" }).click()
    await page.waitForURL("/workspace?mode=editor")
    await page.locator("#tiptap-editor").waitFor()
  })
})
