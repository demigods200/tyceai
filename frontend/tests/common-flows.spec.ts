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
