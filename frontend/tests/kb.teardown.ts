import { expect, test as teardown } from "@playwright/test"

teardown("Clean up Knowledge Base test files", async ({ page }) => {
  await page.goto("/files")
  await page.waitForLoadState("networkidle")

  // Wait for skeleton loaders to disappear (they have animate-pulse class)
  await page.waitForSelector(".animate-pulse", { state: "hidden", timeout: 5000 }).catch(() => null)

  // If there are no files to delete, skip teardown
  const fileCount = await page.locator("[role='listitem'][aria-description]").count()
  console.log("Number of files in KB:", fileCount)
  if (fileCount === 0) {
    console.log("No files to delete, skipping cleanup")
    return
  }

  // Select all files with hotkey
  await page.keyboard.press(process.platform === "darwin" ? "Meta+a" : "Control+a")

  // Wait for selection bar to appear with text showing selected items
  await page.waitForSelector("text=/\\d+ items? selected/", { timeout: 2000 })

  // Click the delete button in the bottom selection bar
  const selectionBar = page.locator('.fixed.bottom-0:has-text("selected")')
  const deleteButton = selectionBar
    .locator("button")
    .filter({ has: page.locator("svg") })
    .nth(2)
  await deleteButton.click()
  
  await page.getByText("Delete Confirmation").waitFor({ state: "visible", timeout: 5000 })
  await page.getByTestId("confirm-delete").click()

  // Wait for delete to complete
  await page.waitForResponse((res) => res.request().method() === "POST" && res.url().includes("bulk"), {
    timeout: 10000,
  })

  // Wait for files to be removed and check KB is empty
  await page.waitForTimeout(1000)
  const fileCountAfter = await page.locator("[role='listitem'][aria-description]").count()
  expect(fileCountAfter).toBe(0)
})
