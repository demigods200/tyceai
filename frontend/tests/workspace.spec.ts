import path from "path"
import { fileURLToPath } from "url"
import { expect, test } from "@playwright/test"

const __dirname = path.dirname(fileURLToPath(import.meta.url))

test.describe("send chat message", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/workspace?mode=chat")

    // so that sidebar is closed
    await page.mouse.move(page.viewportSize()!.width / 2, page.viewportSize()!.height / 2)
  })

  test("1-normal-conversation", async ({ page }) => {
    await page.waitForLoadState("networkidle")
    // await expect(page).toHaveScreenshot("1-1-chat-initial.png")

    await page.locator("#rich-compose").fill("Hi")
    await page.locator("#send-button").click()
    await page.waitForURL((url) => url.searchParams.has("chatId"))
    await expect(page.getByTestId("assistant-message")).toBeVisible()
    await expect(page.locator("#send-button")).toBeDisabled()

    // await expect(page).toHaveScreenshot("1-2-chat-conversation.png", {
    //   mask: [page.getByTestId("assistant-message")],
    // })
  })

  test("2-search", async ({ page }) => {
    await page.locator("#rich-compose").fill("Do we have any contracts?")
    await page.getByRole("button", { name: "Search" }).click()
    await expect(page.getByTestId("kb-selector-file-item").first()).toBeVisible()

    // await expect(page).toHaveScreenshot("2-1-search-selector.png", {
    //   mask: [page.getByTestId("kb-selector-file-item")],
    // })

    await page.getByRole("button", { name: "Select All" }).click()
    await page.locator("#send-button").click()
    await page.waitForURL((url) => url.searchParams.has("chatId"))
    await expect(page.getByTestId("knowledge-tool-message")).toBeVisible()
    await expect(page.getByTestId("assistant-message")).toBeVisible()
    await expect(page.locator("#send-button")).toBeDisabled()

    // await expect(page).toHaveScreenshot("2-2-search-response.png", {
    //   maxDiffPixelRatio: 0.03,
    //   maxDiffPixels: 100000,
    // })
  })

  test("3-attach-pdf-file", async ({ page }) => {
    await page.getByRole("button", { name: "Add" }).click()
    await page.getByRole("button", { name: "Upload" }).click()
    await page.getByTestId("upload-from-computer").setInputFiles(path.join(__dirname, "files/Contract.pdf"))
    await expect(page.getByTestId("attachment-item").filter({ hasText: "Contract.pdf" })).toBeVisible()
    await expect(page.getByTestId("attachment-item").first().locator("button").last()).toHaveAttribute(
      "data-status",
      "completed",
    )

    // await expect(page).toHaveScreenshot("3-1-pdf-attached.png")

    await page.locator("#rich-compose").fill("Can you give a very short summary of this attachment in 1 sentence?")
    await page.locator("#send-button").click()
    await page.waitForURL((url) => url.searchParams.has("chatId"))

    // Wait for the send button to not be in loading state (assistant finished responding)
    await expect(page.locator("#send-button")).toBeDisabled()
    await expect(page.getByTestId("assistant-message")).toBeVisible()

    // await expect(page).toHaveScreenshot("3-2-pdf-response.png", {
    //   maxDiffPixelRatio: 0.03,
    //   maxDiffPixels: 100000,
    // })
  })

  test("4-attach-docx-file", async ({ page }) => {
    await page.getByRole("button", { name: "Add" }).click()
    await page.getByRole("button", { name: "Upload" }).click()
    await page.getByTestId("upload-from-computer").setInputFiles(path.join(__dirname, "files/Meeting Notes.docx"))
    await expect(page.getByTestId("attachment-item").filter({ hasText: "Meeting Notes.docx" })).toBeVisible()
    await expect(page.getByTestId("attachment-item").first().locator("button").last()).toHaveAttribute(
      "data-status",
      "completed",
    )

    // await expect(page).toHaveScreenshot("4-1-docx-attached.png")

    await page.locator("#rich-compose").fill("Can you give a very short summary of this attachment in 1 sentence?")
    await page.locator("#send-button").click()
    await page.waitForURL((url) => url.searchParams.has("chatId"))

    // Wait for the send button to not be in loading state (assistant finished responding)
    await expect(page.locator("#send-button")).toBeDisabled()
    await expect(page.getByTestId("assistant-message")).toBeVisible()

    // await expect(page).toHaveScreenshot("4-2-docx-response.png", {
    //   maxDiffPixelRatio: 0.03,
    //   maxDiffPixels: 100000,
    // })
  })

  test("5-attach-many-files-of-different-formats", async ({ page }) => {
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
    await expect(page.getByTestId("attachment-item").filter({ hasText: "Contract.pdf" })).toBeVisible()
    await expect(page.getByTestId("attachment-item").filter({ hasText: "Meeting Notes.docx" })).toBeVisible()
    await expect(
      page.getByTestId("attachment-item").filter({ hasText: "Supplier Assurance Questionnaire.xlsx" }),
    ).toBeVisible()
    await expect(
      page.getByTestId("attachment-item").filter({ hasText: "Tyce Pitch Deck - Feb 2025.pptx" }),
    ).toBeVisible()
    await expect(page.getByTestId("attachment-item").first().locator("button").last()).toHaveAttribute(
      "data-status",
      "completed",
    )
    await expect(page.getByTestId("attachment-item").nth(1).locator("button").last()).toHaveAttribute(
      "data-status",
      "completed",
    )
    await expect(page.getByTestId("attachment-item").nth(2).locator("button").last()).toHaveAttribute(
      "data-status",
      "completed",
    )
    await expect(page.getByTestId("attachment-item").nth(3).locator("button").last()).toHaveAttribute(
      "data-status",
      "completed",
    )

    // await expect(page).toHaveScreenshot("5-1-multiple-files-attached.png")

    await page.locator("#rich-compose").fill("Can you give a very short summary of each attachment in 1 sentence?")
    await page.locator("#send-button").click()
    await page.waitForURL((url) => url.searchParams.has("chatId"))
  })

  test("6-edit-user-message", async ({ page }) => {
    test.setTimeout(70_000)
    await page.locator("#rich-compose").fill("Do we have any contracts?")
    await page.getByRole("button", { name: "Search" }).click()
    await expect(page.getByTestId("kb-selector-file-item").first()).toBeVisible()
    await page.getByRole("button", { name: "Select All" }).click()
    await page.locator("#send-button").click()
    await page.waitForURL((url) => url.searchParams.has("chatId"))
    await expect(page.getByTestId("knowledge-tool-message")).toBeVisible()
    await expect(page.getByTestId("assistant-message")).toBeVisible()
    await expect(page.locator("#send-button")).toBeDisabled()

    // Hover over the user message and click edit button
    const userMessage = page.getByTestId("user-message")
    await userMessage.hover()
    await page.getByTestId("edit-message-button").click()

    // await expect(page).toHaveScreenshot("6-1-edit-message-mode.png", {
    //   maxDiffPixelRatio: 0.4,
    //   maxDiffPixels: 25000,
    // })

    // Edit and resend the message
    await page.locator("#rich-compose").fill("Search for RFPs")
    await expect(page.locator("#send-button")).toBeEnabled()
    await page.locator("#send-button").click()

    // Previous message should be removed
    await expect(page.getByTestId("assistant-message")).toHaveCount(1)
    await expect(page.locator("#send-button")).toBeDisabled()

    // await expect(page).toHaveScreenshot("6-2-edit-message-mode.png", {
    //   maxDiffPixelRatio: 0.4,
    //   maxDiffPixels: 25000,
    // })
  })
})

test.describe("generate (from chat)", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/workspace?mode=chat")
    await page.waitForLoadState("networkidle")
  })

  test("6-accept-edits", async ({ page }) => {
    // await expect(page).toHaveScreenshot("6-1-workspace-generate-initial.png")

    await page.locator("#rich-compose").fill("Can you generate an anecdote?")
    await page.getByRole("button", { name: "Generate" }).click()
    await page.locator("#send-button").click()
    await expect(page.getByTestId("edit-tool-message")).toBeVisible()
    await expect(page.locator("#send-button")).toBeDisabled()

    // await expect(page).toHaveScreenshot("6-2-edit-tool-message.png", { maxDiffPixelRatio: 0.04, maxDiffPixels: 100000 })

    await page.getByTestId("edit-tool-apply").click()
    await page.waitForURL((url) => url.searchParams.get("mode") === "both")
    await expect(page.getByTestId("edit-tool-preview")).toBeVisible()
    await expect(page.locator("#send-button")).toBeDisabled()

    await expect(page).toHaveScreenshot("6-3-both-mode-edit-preview.png", {
      maxDiffPixelRatio: 0.04,
      maxDiffPixels: 100000,
    })

    await page.getByTestId("edit-tool-preview").hover()
    await expect(page.getByTestId("edit-tool-accept")).toBeVisible()
    await page.getByTestId("edit-tool-accept-all").click()
    await expect(page.getByTestId("edit-tool-preview")).toBeHidden()
    await expect(page.locator("#send-button")).toBeDisabled()
    await page.waitForTimeout(1000) // ms

    // await expect(page).toHaveScreenshot("6-4-after-accept-edits.png", {
    //   maxDiffPixelRatio: 0.04,
    //   maxDiffPixels: 100000,
    // })
  })

  test("7-reject-edits", async ({ page }) => {
    await page.locator("#rich-compose").fill("Can you generate an anecdote?")
    await page.getByRole("button", { name: "Generate" }).click()
    await page.locator("#send-button").click()
    await expect(page.getByTestId("edit-tool-message")).toBeVisible()
    await page.getByTestId("edit-tool-apply").click()
    await page.waitForURL((url) => url.searchParams.get("mode") === "both")
    await expect(page.getByTestId("edit-tool-preview")).toBeVisible()
    await page.getByTestId("edit-tool-preview").focus()

    // await expect(page).toHaveScreenshot("7-1-before-reject-edits.png", {
    //   maxDiffPixelRatio: 0.03,
    //   maxDiffPixels: 100000,
    // })

    await page.getByTestId("edit-tool-reject-all").click()
    await expect(page.getByTestId("edit-tool-preview")).toBeHidden()

    // await expect(page).toHaveScreenshot("7-2-after-reject-edits.png", {
    //   maxDiffPixelRatio: 0.03,
    //   maxDiffPixels: 100000,
    // })
  })

  // test("8-accept-multiple-edits", async ({ page }) => {
  //   test.setTimeout(2 * 60_000)
  //   await page.getByRole("button", { name: "Generate" }).click()
  //   const toGenerate = ["joke", "anecdote", "haiku"]

  //   // Initial 3 paragraph generation
  //   for (let idx = 0; idx < 3; idx++) {
  //     await page.locator("#rich-compose").fill(`Can you generate a 1 sentence ${toGenerate[idx]}?`)
  //     await expect(page.locator("#send-button")).toBeEnabled()
  //     await expect(page.locator("#send-button svg.animate-spin")).toBeHidden()
  //     await page.locator("#send-button").click()
  //     await expect(page.getByTestId("edit-tool-message")).toHaveCount(idx + 1)
  //     await expect(page.getByTestId("edit-tool-apply").nth(idx)).toBeVisible()
  //     await page.getByTestId("edit-tool-apply").nth(idx).click()
  //     await page.waitForURL((url) => url.searchParams.get("mode") === "both")
  //     await expect(page.getByTestId("edit-tool-preview")).toBeVisible()
  //     await page.getByTestId("edit-tool-preview").focus()
  //     await page.getByTestId("edit-tool-accept").click()
  //     await page.waitForURL((url) => url.searchParams.has("documentId"))
  //   }
  //   // Now editor should have 3 paragraphs in it

  //   await expect(page).toHaveScreenshot("8-1-three-paragraphs.png", {
  //     maxDiffPixelRatio: 0.03,
  //     maxDiffPixels: 100000,
  //   })

  //   // We request an edit affects multiple nodes
  //   await page.locator("#rich-compose").fill("Can you generate a translation of everything to french?")
  //   await page.locator("#send-button").click()
  //   await page.getByTestId("edit-tool-apply").last().click()
  //   await expect(page.getByTestId("edit-tool-preview")).toHaveCount(3)

  //   await expect(page).toHaveScreenshot("8-2-multiple-edit-previews.png", {
  //     maxDiffPixelRatio: 0.03,
  //     maxDiffPixels: 100000,
  //   })

  //   await page.getByTestId("edit-tool-accept-all").click()
  //   await expect(page.getByTestId("edit-tool-preview")).toBeHidden()

  //   await expect(page).toHaveScreenshot("8-3-after-accept-all-edits.png", {
  //     maxDiffPixelRatio: 0.03,
  //     maxDiffPixels: 100000,
  //   })
  // })
})
