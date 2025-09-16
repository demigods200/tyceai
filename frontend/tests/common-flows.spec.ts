import path from "path"
import { fileURLToPath } from "url"
import { expect, test } from "@playwright/test"

const __dirname = path.dirname(fileURLToPath(import.meta.url))

test("fill up order form using meeting notes and prep", async ({ page }) => {
  const timeout = 5 * 60 * 1_000 // 5 min timeout
  test.setTimeout(timeout)

  await page.goto("/workspace?mode=chat")

  // Attach Contract, Meeting Notes and Meeting Prep
  await page.getByRole("button", { name: "Add" }).click()
  await page.getByRole("button", { name: "Upload" }).click()
  await page
    .getByRole("button", { name: "Choose File", exact: true })
    .setInputFiles([
      path.join(__dirname, "files/Order Form.docx"),
      path.join(__dirname, "files/Meeting Notes.docx"),
      path.join(__dirname, "files/Meeting Prep.docx"),
    ])
  await page.locator("#rich-compose").click()
  await page
    .locator("#rich-compose")
    .fill(
      "Can you generate edits to fill up the first page of the Order Form contract using given meeting notes and prep?",
    )
  await page.getByRole("button", { name: "Generate" }).click()
  await page.locator("#send-button").click()

  // Generate should only return 1 edit
  const startTime = performance.now()
  await expect(page.getByTestId("edit-tool-apply")).toBeVisible({ timeout })
  await expect(page.getByTestId("edit-tool-message")).toHaveCount(1)
  const endTime = performance.now()
  const loadTime = (endTime - startTime) / 1000
  console.log(`Order Form Generation took ${loadTime.toFixed(2)}s`)

  // Apply edit in Editor
  await page.getByTestId("edit-tool-apply").click()
  await page.waitForURL((url) => url.searchParams.get("mode") === "both")
  await page.getByTestId("edit-tool-accept-all").click()
  await page.waitForURL((url) => url.searchParams.has("documentId"))
})

test("upload files to KB and attach from KB in chat", async ({ page }) => {
  await page.goto("/files")

  await page.getByRole("button", { name: "Upload" }).click()
  await page.getByTestId("upload-folder").waitFor({ state: "attached" })
  await page.getByTestId("upload-folder").setInputFiles(path.join(__dirname, "files/folder_to_test"))
  const item = page
    .getByRole("listitem")
    .filter({ hasText: /^folder_to_test$/ })
    .first()
  await expect(item).toBeVisible()

  await page.locator("body").hover({ position: { x: 10, y: 10 } })
  await page.getByTestId("new-button-in-sidebar").click()
  await page.getByTestId("new-chat-button-in-sidebar").click()
  await page.waitForURL((url) => url.pathname === "/workspace" && !url.searchParams.has("chatId"))
  await page.getByRole("button", { name: "Add" }).click()
  await page.getByTestId("upload-from-kb-button-in-compose-message").click()

  await page.getByText("folder_to_test").first().dblclick()
  await page.getByTestId("kb-selector-file-item").filter({ hasText: "Meeting Notes.tc" }).first().click()
  await page
    .getByTestId("kb-selector-file-item")
    .filter({ hasText: "Contract.pdf" })
    .first()
    .click({ modifiers: ["ControlOrMeta"] })
  await page.getByRole("button", { name: "Select" }).click()

  await expect(page.getByTestId("attachment-item").filter({ hasText: "Meeting Notes.tc" })).toBeVisible()
  await expect(page.getByTestId("attachment-item").filter({ hasText: "Contract.pdf" })).toBeVisible()

  await page.locator("#rich-compose").fill("Can you give a very short summary of these attachments in 1 sentence each?")
  await page.locator("#send-button").click()
  await page.waitForURL((url) => url.searchParams.has("chatId"))
  await expect(page.getByTestId("assistant-message")).toBeVisible()
  await expect(page.locator("#send-button svg.animate-spin")).toBeHidden()
})

// NOTE: this test depends on the "upload files to KB and attach from KB in chat" test
test("search from home page", async ({ page }) => {
  await page.goto("/")
  await page.locator("#rich-compose").fill("Do we have any contracts?")
  await page.getByRole("button", { name: "Search" }).click()
  await page.getByText("folder_to_test").first().click()
  await page.getByRole("button", { name: "Select Folders" }).click()

  await page.locator("#send-button").click()
  await page.waitForURL((url) => url.searchParams.has("chatId"))
  await expect(page.getByTestId("assistant-message")).toBeVisible()
  await expect(page.locator("#send-button svg.animate-spin")).toBeHidden()
})
