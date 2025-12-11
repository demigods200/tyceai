import path from "node:path"
import { fileURLToPath } from "node:url"
import { cleanupFolderDocuments, getBearerToken } from "e2e/utils/api-helpers"

import { test } from "../../fixtures/pages"

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

// Track uploaded documents for cleanup
const uploadedFolders: string[] = []

test.describe("Document Management", () => {
  test.beforeEach(async ({ homePage }) => {
    await homePage.navigate()
    await homePage.waitForPageLoad()
  })

  test.afterAll(async ({ request }) => {
    // Clean up all uploaded folders using stored auth token
    if (uploadedFolders.length > 0) {
      const authToken = getBearerToken()
      await cleanupFolderDocuments(request, uploadedFolders, authToken)
      uploadedFolders.length = 0
    }
  })

  test("Upload Folder With Mixed Supported/Unsupported Files", async ({ documentsPage }) => {
    const testFolderName = "document-management"
    const testFolderPath = path.join(__dirname, "../../data/test-files", testFolderName)
    let skippedCount = 1
    const unsupportedFileExtensions = [".zip"]

    // Check if OS is macOS and add .ds_store to unsupported files
    if (process.platform === "darwin") {
      unsupportedFileExtensions.push(".ds_store")
      skippedCount += 1
    }

    console.log(`Uploading folder from path: ${testFolderPath}`)

    // Navigate to Documents page
    await documentsPage.navigate()

    // Upload a folder with mixed file types
    // Mixed Supported(ie: .pdf, .tc) and
    // Unsupported Files (ie: .exe, .zip..)
    await documentsPage.uploadFolder(testFolderPath)

    // Verify unsupported files are rejected with a clear message
    await documentsPage.verifyUploadFilesAreSkipped(skippedCount, unsupportedFileExtensions)

    // Verify supported files are uploaded successfully
    // await documentsPage.verifyUploadProgressCompleted(1)
    uploadedFolders.push(testFolderName)
  })
})
