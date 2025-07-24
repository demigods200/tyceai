import { expect, test } from "@playwright/test"

test.describe("Send Chat Message", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("http://localhost:3000/workspace?mode=chat")
  })

  test("Normal Conversation", async ({ page }) => {
    await page.locator("#rich-compose").fill("Hi")
    await page.locator("#send-button").click()
    await page.waitForURL((url) => url.searchParams.has("chatId"))
    await expect(page.getByTestId("assistant-message")).toBeVisible()
  })

  test("Search", async ({ page }) => {
    await page.locator("#rich-compose").fill("Do we have any contracts?")
    await page.getByRole("button", { name: "Search" }).click()
    await page.locator("#send-button").click()
    await page.waitForURL((url) => url.searchParams.has("chatId"))
    await expect(page.getByTestId("knowledge-tool-message")).toBeVisible()
    await expect(page.getByTestId("assistant-message")).toBeVisible()
  })
})

test.describe("Generate (From Chat)", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("http://localhost:3000/workspace?mode=chat")
  })

  test("Accept Edits", async ({ page }) => {
    await page.locator("#rich-compose").fill("Can you add an anecdote?")
    await page.getByRole("button", { name: "Generate" }).click()
    await page.locator("#send-button").click()
    await expect(page.getByTestId("edit-tool-message")).toBeVisible()
    await page.getByTestId("edit-tool-apply").click()
    await page.waitForURL((url) => url.searchParams.get("mode") === "both")
    await expect(page.getByTestId("edit-tool-preview")).toBeVisible()
    await page.getByTestId("edit-tool-preview").focus()
    await page.getByTestId("edit-tool-accept").click()
    await expect(page.getByTestId("edit-tool-preview")).toBeHidden()
  })

  test("Reject Edits", async ({ page }) => {
    await page.locator("#rich-compose").fill("Can you add an anecdote?")
    await page.getByRole("button", { name: "Generate" }).click()
    await page.locator("#send-button").click()
    await expect(page.getByTestId("edit-tool-message")).toBeVisible()
    await page.getByTestId("edit-tool-apply").click()
    await page.waitForURL((url) => url.searchParams.get("mode") === "both")
    await expect(page.getByTestId("edit-tool-preview")).toBeVisible()
    await page.getByTestId("edit-tool-preview").focus()
    await page.getByTestId("edit-tool-reject").click()
    await expect(page.getByTestId("edit-tool-preview")).toBeHidden()
  })

  test("Accept (Multiple) Edits", async ({ page }) => {
    await page.getByRole("button", { name: "Generate" }).click()

    // Initial 3 paragraph generation
    for (let idx = 0; idx < 3; idx++) {
      await page.locator("#rich-compose").fill("Can you add a small paragraph?")
      await page.locator("#send-button").click()
      await expect(page.getByTestId("edit-tool-message")).toHaveCount(idx + 1)
      await page.getByTestId("edit-tool-apply").last().click()
      await page.waitForURL((url) => url.searchParams.get("mode") === "both")
      await expect(page.getByTestId("edit-tool-preview")).toBeVisible()
      await page.getByTestId("edit-tool-preview").focus()
      await page.getByTestId("edit-tool-accept").click()
      await page.waitForURL((url) => url.searchParams.has("documentId"))
    }
    // Now editor should have 3 paragraphs in it

    // We request an edit affects multiple nodes
    await page.locator("#rich-compose").fill("Can you translate everything to french?")
    await page.locator("#send-button").click()
    await page.getByTestId("edit-tool-apply").last().click()
    await expect(page.getByTestId("edit-tool-preview")).toHaveCount(3)
    await page.getByTestId("edit-tool-accept-all").click()
    await expect(page.getByTestId("edit-tool-preview")).toBeHidden()
  })
})
