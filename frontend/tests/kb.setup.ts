import path from "path"
import { fileURLToPath } from "url"
import { expect, test as setup } from "@playwright/test"

const __dirname = path.dirname(fileURLToPath(import.meta.url))

setup("Upload test files to Knowledge Base", async ({ page }) => {
  setup.setTimeout(120_000) // to allow for uploads to complete
  await page.goto("/files")

  await page.waitForLoadState("networkidle")

  // Wait for skeleton loaders to disappear
  await page.waitForSelector(".animate-pulse", { state: "hidden", timeout: 5000 }).catch(() => null)

  // If there are already files in KB, delete them for reproducibility
  const fileCount = await page.locator("[role='listitem'][aria-description]").count()
  console.log("Number of files in KB:", fileCount)
  if (fileCount > 0) {
    console.log("Files already exist in KB, deleting them for clean setup...")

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

    // Wait for files to be removed and verify KB is empty
    await page.waitForTimeout(5000)
    const fileCountAfter = await page.locator("[role='listitem'][aria-description]").count()
    expect(fileCountAfter).toBe(0)
    console.log("Successfully deleted existing files")
  }

  // Upload a PDF file for testing
  await page.getByRole("button", { name: "Upload", exact: true }).click()
  await page.getByText("Upload Files").waitFor({ state: "visible", timeout: 5000 })
  await page.getByTestId("upload-file").setInputFiles(path.join(__dirname, "files/Contract.pdf"))

  // Wait for PDF upload to complete
  const pdfItem = page.getByRole("listitem").filter({ hasText: "Contract.pdf" }).first()
  await expect(pdfItem).toBeVisible({ timeout: 15000 })

  // Upload a DOCX file for testing
  await page.getByRole("button", { name: "Upload" }).click()
  await page.getByText("Upload Files").waitFor({ state: "visible", timeout: 5000 })
  await page.getByTestId("upload-file").setInputFiles(path.join(__dirname, "files/Meeting Notes.docx"))

  // Wait for DOCX upload to complete
  const docxItem = page.getByRole("listitem").filter({ hasText: "Meeting Notes.tc" }).first()
  await expect(docxItem).toBeVisible({ timeout: 15000 })

  // Upload a folder with multiple files for testing
  await page.getByRole("button", { name: "Upload" }).click()
  await page.getByText("Upload Folder").waitFor({ state: "visible", timeout: 5000 })
  await page.getByTestId("upload-folder").setInputFiles(path.join(__dirname, "files/folder_to_test"))

  // Wait for folder to be created in the file list
  const folderItem = page
    .getByRole("listitem")
    .filter({ hasText: /^folder_to_test$/ })
    .first()
  await expect(folderItem).toBeVisible({ timeout: 15000 })

  // Verify folder contents
  await folderItem.dblclick()
  await page.waitForURL((url) => url.pathname.includes("files/folder_to_test"))
  const itemInFolder = page.getByRole("listitem").filter({ hasText: "Contract2.pdf" }).first()
  await expect(itemInFolder).toBeVisible()
  const itemInFolder2 = page.getByRole("listitem").filter({ hasText: "Meeting Notes.tc" }).first()
  await expect(itemInFolder2).toBeVisible()

  // Navigate back to root folder
  await page.getByTestId("home-button-in-breadcrumbs").click()
  await page.waitForURL((url) => url.pathname.includes("/files") && !url.pathname.includes("folder_to_test"))

  // Upload multiple test folders
  const additionalFolders = ["many_pdfs", "deeply_nested", "Copy of folder_to_test"]
  for (const folderName of additionalFolders) {
    const folderPath = path.join(__dirname, "files", folderName)
    console.log("Uploading folder", folderPath)
    await page.getByRole("button", { name: "Upload", exact: true }).click()
    await page.getByText("Upload Folder").waitFor({ state: "visible", timeout: 5000 })
    await page.getByTestId("upload-folder").setInputFiles(folderPath)
    await page.waitForTimeout(2500) // Wait for upload to start
  }

  // Check if the upload progress bar appears and shows "Uploaded X items"
  const uploadProgressBar = page.locator("text=/Uploading \\d+ items?/").or(page.locator("text=/Uploaded \\d+ items?/"))
  await expect(uploadProgressBar).toBeVisible({ timeout: 10000 })

  // Click to open the upload progress dialog to verify all succeeded
  const expandUploadProgress = page.getByTestId("expand-upload-progress")
  await expandUploadProgress.click()
  await page.waitForSelector('[role="dialog"]', { timeout: 5000 })

  // Check that all uploads succeeded by verifying all icons are green check marks
  const greenCheckIcons = page.locator(".text-green-800")
  const totalItems = additionalFolders.length + 3 // 3 initial uploads + additional folders
  await expect(greenCheckIcons).toHaveCount(totalItems, { timeout: 120_000 })

  // Close the upload progress dialog and check "Uploaded X items"
  await page.getByRole("button", { name: "Minimize", exact: true }).click()
  await page.waitForTimeout(500)
  await expect(page.locator("text=/Uploaded \\d+ items?/")).toBeVisible()

  // Close upload-progress
  await page.getByTestId("cancel-upload-progress").click()

  console.log("All folders uploaded successfully")
})
