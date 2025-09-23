import path from "path"
import { fileURLToPath } from "url"
import { expect, test } from "@playwright/test"

const __dirname = path.dirname(fileURLToPath(import.meta.url))

test.describe("send chat message", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/workspace?mode=chat")
  })

  test("normal conversation", async ({ page }) => {
    await expect(page).toHaveScreenshot("workspace-chat-initial.png")

    await page.locator("#rich-compose").fill("Hi")
    await page.locator("#send-button").click()
    await page.waitForURL((url) => url.searchParams.has("chatId"))
    await expect(page.getByTestId("assistant-message")).toBeVisible()
    await expect(page.locator("#send-button svg.animate-spin")).toBeHidden()

    // Take screenshot of workspace with chat conversation
    await expect(page).toHaveScreenshot("workspace-chat-conversation.png", {
      mask: [page.getByTestId("assistant-message")],
    })
  })

  test("search", async ({ page }) => {
    await page.locator("#rich-compose").fill("Do we have any contracts?")
    await page.getByRole("button", { name: "Search" }).click()

    // Take screenshot of search results interface
    await expect(page).toHaveScreenshot("workspace-search-results.png")

    await page.getByRole("button", { name: "Select All" }).click()
    await page.locator("#send-button").click()
    await page.waitForURL((url) => url.searchParams.has("chatId"))
    await expect(page.getByTestId("knowledge-tool-message")).toBeVisible()
    await expect(page.getByTestId("assistant-message")).toBeVisible()
    await expect(page.locator("#send-button svg.animate-spin")).toBeHidden()

    // Take screenshot of workspace with search-based chat response
    await expect(page).toHaveScreenshot("workspace-search-response.png", {
      mask: [page.getByTestId("knowledge-tool-message"), page.getByTestId("assistant-message")],
    })
  })

  test("attach pdf file", async ({ page }) => {
    await page.getByRole("button", { name: "Add" }).click()
    await page.getByRole("button", { name: "Upload" }).click()
    await page.getByTestId("upload-from-computer").setInputFiles(path.join(__dirname, "files/Contract.pdf"))
    await expect(page.getByText("Contract.pdf")).toBeVisible()

    // Take screenshot of workspace with attached PDF file
    await expect(page).toHaveScreenshot("workspace-pdf-attached.png")

    await page.locator("#rich-compose").fill("Can you give a very short summary of this attachment in 1 sentence?")
    await page.locator("#send-button").click()
    await page.waitForURL((url) => url.searchParams.has("chatId"))

    // Wait for the send button to not be in loading state (assistant finished responding)
    await expect(page.locator("#send-button svg.animate-spin")).toBeHidden()
    await expect(page.getByTestId("assistant-message")).toBeVisible()

    // Take screenshot of workspace with PDF analysis response
    await expect(page).toHaveScreenshot("workspace-pdf-response.png", {
      mask: [page.getByTestId("assistant-message")],
    })
  })

  test("attach docx file", async ({ page }) => {
    await page.getByRole("button", { name: "Add" }).click()
    await page.getByRole("button", { name: "Upload" }).click()
    await page.getByTestId("upload-from-computer").setInputFiles(path.join(__dirname, "files/Meeting Notes.docx"))
    await expect(page.getByText("Meeting Notes.docx")).toBeVisible()

    // Take screenshot of workspace with attached DOCX file
    await expect(page).toHaveScreenshot("workspace-docx-attached.png")

    await page.locator("#rich-compose").fill("Can you give a very short summary of this attachment in 1 sentence?")
    await page.locator("#send-button").click()
    await page.waitForURL((url) => url.searchParams.has("chatId"))

    // Wait for the send button to not be in loading state (assistant finished responding)
    await expect(page.locator("#send-button svg.animate-spin")).toBeHidden()
    await expect(page.getByTestId("assistant-message")).toBeVisible()

    // Take screenshot of workspace with DOCX analysis response
    await expect(page).toHaveScreenshot("workspace-docx-response.png", {
      mask: [page.getByTestId("assistant-message")],
    })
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

    // Take screenshot of workspace with multiple attached files
    await expect(page).toHaveScreenshot("workspace-multiple-files-attached.png")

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
    // Take screenshot of initial workspace in generate mode
    await expect(page).toHaveScreenshot("workspace-generate-initial.png")

    await page.locator("#rich-compose").fill("Can you generate an anecdote?")
    await page.getByRole("button", { name: "Generate" }).click()
    await page.locator("#send-button").click()
    await expect(page.getByTestId("edit-tool-message")).toBeVisible()

    // Take screenshot of edit tool message
    await expect(page).toHaveScreenshot("workspace-edit-tool-message.png", {
      mask: [page.getByTestId("edit-tool-message")],
    })

    await page.getByTestId("edit-tool-apply").click()
    await page.waitForURL((url) => url.searchParams.get("mode") === "both")
    await expect(page.getByTestId("edit-tool-preview")).toBeVisible()

    // Take screenshot of both mode with edit preview
    await expect(page).toHaveScreenshot("workspace-both-mode-edit-preview.png", {
      mask: [page.getByTestId("edit-tool-preview")],
    })

    await page.getByTestId("edit-tool-preview").focus()
    await page.getByTestId("edit-tool-accept").click()
    await expect(page.getByTestId("edit-tool-preview")).toBeHidden()

    // Take screenshot after accepting edits
    await expect(page).toHaveScreenshot("workspace-after-accept-edits.png")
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

    // Take screenshot before rejecting edits
    await expect(page).toHaveScreenshot("workspace-before-reject-edits.png", {
      mask: [page.getByTestId("edit-tool-preview")],
    })

    await page.getByTestId("edit-tool-reject").click()
    await expect(page.getByTestId("edit-tool-preview")).toBeHidden()

    // Take screenshot after rejecting edits
    await expect(page).toHaveScreenshot("workspace-after-reject-edits.png")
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

    // Take screenshot after generating 3 paragraphs
    await expect(page).toHaveScreenshot("workspace-three-paragraphs.png")

    // We request an edit affects multiple nodes
    await page.locator("#rich-compose").fill("Can you generate a translation of everything to french?")
    await page.locator("#send-button").click()
    await page.getByTestId("edit-tool-apply").last().click()
    await expect(page.getByTestId("edit-tool-preview")).toHaveCount(3)

    // Take screenshot with multiple edit previews
    await expect(page).toHaveScreenshot("workspace-multiple-edit-previews.png", {
      mask: [page.getByTestId("edit-tool-preview")],
    })

    await page.getByTestId("edit-tool-accept-all").click()
    await expect(page.getByTestId("edit-tool-preview")).toBeHidden()

    // Take screenshot after accepting all edits
    await expect(page).toHaveScreenshot("workspace-after-accept-all-edits.png", {
      mask: [page.getByTestId("edit-tool-preview")],
    })
  })
})
