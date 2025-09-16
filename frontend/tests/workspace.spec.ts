import path from "path"
import { fileURLToPath } from "url"
import { expect, test } from "@playwright/test"

const __dirname = path.dirname(fileURLToPath(import.meta.url))

test.describe("send chat message", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/workspace?mode=chat")
  })

  test("normal conversation", async ({ page }) => {
    await page.locator("#rich-compose").fill("Hi")
    await page.locator("#send-button").click()
    await page.waitForURL((url) => url.searchParams.has("chatId"))
    await expect(page.getByTestId("assistant-message")).toBeVisible()
  })

  test("search", async ({ page }) => {
    await page.locator("#rich-compose").fill("Do we have any contracts?")
    await page.getByRole("button", { name: "Search" }).click()
    await page.getByRole("button", { name: "Select All" }).click()
    await page.locator("#send-button").click()
    await page.waitForURL((url) => url.searchParams.has("chatId"))
    await expect(page.getByTestId("knowledge-tool-message")).toBeVisible()
    await expect(page.getByTestId("assistant-message")).toBeVisible()
  })

  test("attach pdf file", async ({ page }) => {
    await page.getByRole("button", { name: "Add" }).click()
    await page.getByRole("button", { name: "Upload" }).click()
    await page.getByTestId("upload-from-computer").setInputFiles(path.join(__dirname, "files/Contract.pdf"))
    await expect(page.getByText("Contract.pdf")).toBeVisible()

    await page.locator("#rich-compose").fill("Can you give a very short summary of this attachment in 1 sentence?")
    await page.locator("#send-button").click()
    await page.waitForURL((url) => url.searchParams.has("chatId"))

    // Wait for the send button to not be in loading state (assistant finished responding)
    await expect(page.locator("#send-button svg.animate-spin")).toBeHidden()
    await expect(page.getByTestId("assistant-message")).toBeVisible()
  })

  test("attach docx file", async ({ page }) => {
    await page.getByRole("button", { name: "Add" }).click()
    await page.getByRole("button", { name: "Upload" }).click()
    await page.getByTestId("upload-from-computer").setInputFiles(path.join(__dirname, "files/Meeting Notes.docx"))
    await expect(page.getByText("Meeting Notes.docx")).toBeVisible()

    await page.locator("#rich-compose").fill("Can you give a very short summary of this attachment in 1 sentence?")
    await page.locator("#send-button").click()
    await page.waitForURL((url) => url.searchParams.has("chatId"))

    // Wait for the send button to not be in loading state (assistant finished responding)
    await expect(page.locator("#send-button svg.animate-spin")).toBeHidden()
    await expect(page.getByTestId("assistant-message")).toBeVisible()
  })

  test("attach many files of different formats", async ({ page }) => {
    await page.getByRole("button", { name: "Add" }).click()
    await page.getByRole("button", { name: "Upload" }).click()
    await page
      .getByTestId("upload-from-computer")
      .setInputFiles([
        path.join(__dirname, "files/Contract.pdf"),
        path.join(__dirname, "files/Meeting Notes.docx"),
        path.join(__dirname, "files/Supplier Assurance Questionnaire.xlsx"),
        path.join(__dirname, "files/Tyce Pitch Deck - Feb 2025.pptx"),
      ])
    await expect(page.getByText("Contract.pdf")).toBeVisible()
    await expect(page.getByText("Meeting Notes.docx")).toBeVisible()
    await expect(page.getByText("Supplier Assurance Questionnaire.xlsx")).toBeVisible()
    await expect(page.getByText("Tyce Pitch Deck - Feb 2025.pptx")).toBeVisible()

    await page.locator("#rich-compose").fill("Can you give a very short summary of each attachment in 1 sentence?")
    await page.locator("#send-button").click()
    await page.waitForURL((url) => url.searchParams.has("chatId"))
  })
})

test.describe("generate (from chat)", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/workspace?mode=chat")
  })

  test("accept edits", async ({ page }) => {
    await page.locator("#rich-compose").fill("Can you generate an anecdote?")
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

  test("reject edits", async ({ page }) => {
    await page.locator("#rich-compose").fill("Can you generate an anecdote?")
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

  test("accept (multiple) edits", async ({ page }) => {
    test.setTimeout(2 * 60_000)
    await page.getByRole("button", { name: "Generate" }).click()

    // Initial 3 paragraph generation
    for (let idx = 0; idx < 3; idx++) {
      await page.locator("#rich-compose").fill("Can you generate a small paragraph?")
      await expect(page.locator("#send-button")).toBeEnabled()
      await page.locator("#send-button").click()
      await expect(page.getByTestId("edit-tool-message")).toHaveCount(idx + 1)
      await expect(page.getByTestId("edit-tool-apply").nth(idx)).toBeVisible()
      await page.getByTestId("edit-tool-apply").nth(idx).click()
      await expect(page.getByTestId("edit-tool-preview")).toBeVisible()
      await page.getByTestId("edit-tool-preview").focus()
      await page.getByTestId("edit-tool-accept").click()
      await page.waitForURL((url) => url.searchParams.has("documentId"))
    }
    // Now editor should have 3 paragraphs in it

    // We request an edit affects multiple nodes
    await page.locator("#rich-compose").fill("Can you generate a translation of everything to french?")
    await page.locator("#send-button").click()
    await page.getByTestId("edit-tool-apply").last().click()
    await expect(page.getByTestId("edit-tool-preview")).toHaveCount(3)
    await page.getByTestId("edit-tool-accept-all").click()
    await expect(page.getByTestId("edit-tool-preview")).toBeHidden()
  })
})
