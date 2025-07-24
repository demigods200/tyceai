import { expect, test } from "@playwright/test"

test("Chat", async ({ page }) => {
  await page.goto("/")
  await page.locator("#rich-compose").fill("Hi")
  await page.locator("#send-button").click()
  await page.waitForURL((url) => url.pathname === "/workspace" && url.searchParams.has("chatId"))
  await expect(page.getByTestId("assistant-message")).toBeVisible()
})

test("Draft a Document", async ({ page }) => {
  await page.goto("/")
  await page.getByRole("button", { name: "Draft a document Create a" }).click()
  await page.waitForURL("/workspace?mode=editor")
  await page.locator("#tiptap-editor").waitFor()
})
