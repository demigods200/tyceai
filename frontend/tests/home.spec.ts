import { expect, test } from "@playwright/test"

test.describe("home", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/")
    await page.waitForLoadState("networkidle")
    
    // so that sidebar is closed
    await page.mouse.move(page.viewportSize()!.width / 2, page.viewportSize()!.height / 2)
  })

  test("1-chat", async ({ page }) => {
    // Take screenshot of initial home page
    await expect(page).toHaveScreenshot("1-1-home-page-initial.png")

    await page.locator("#rich-compose").fill("Hi")
    await page.locator("#send-button").click()
    await page.waitForURL((url) => url.pathname === "/workspace" && url.searchParams.has("chatId"))
    await expect(page.getByTestId("assistant-message")).toBeVisible()
    await expect(page.locator("#send-button svg.animate-spin")).toBeHidden()

    await expect(page).toHaveScreenshot("1-2-workspace-with-chat-response.png", {
      maxDiffPixels: 300,
      mask: [page.getByTestId("assistant-message")],
    })
  })

  test("2-draft-a-document", async ({ page }) => {
    // Take screenshot of initial home page
    await expect(page).toHaveScreenshot("2-1-home-page-initial.png")

    await page.getByRole("button", { name: "New document Create a" }).click()
    await page.waitForURL("/workspace?mode=editor")
    await page.locator("#tiptap-editor").waitFor()

    await expect(page).toHaveScreenshot("2-2-workspace-editor-mode.png")
  })
})
