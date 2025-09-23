import { expect, test } from "@playwright/test"

test.describe("home", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/")
  })

  test("chat", async ({ page }) => {
    // Take screenshot of initial home page
    await expect(page).toHaveScreenshot("home-page-initial.png")

    await page.locator("#rich-compose").fill("Hi")
    await page.locator("#send-button").click()
    await page.waitForURL((url) => url.pathname === "/workspace" && url.searchParams.has("chatId"))
    await expect(page.getByTestId("assistant-message")).toBeVisible()
    await expect(page.locator("#send-button svg.animate-spin")).toBeHidden()

    // Take screenshot of workspace with chat response
    await expect(page).toHaveScreenshot("workspace-with-chat-response.png", {
      maxDiffPixels: 300,
      mask: [page.getByTestId("assistant-message")],
    })
  })

  test("draft a document", async ({ page }) => {
    // Take screenshot of initial home page
    await expect(page).toHaveScreenshot("home-page-initial.png")

    await page.getByRole("button", { name: "Draft a document Create a" }).click()
    await page.waitForURL("/workspace?mode=editor")
    await page.locator("#tiptap-editor").waitFor()

    // Take screenshot of editor workspace
    await expect(page).toHaveScreenshot("workspace-editor-mode.png")
  })
})
