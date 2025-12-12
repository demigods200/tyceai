import path from "node:path"
import { fileURLToPath } from "node:url"
import { cleanupDocuments, getBearerToken } from "e2e/utils/api-helpers"
import { getFilesInDirectory, getFilesPathInDirectory } from "e2e/utils/files-helpers"

import { test } from "../../fixtures/pages"

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

// Track uploaded documents for cleanup
const uploadedDocuments: string[] = []
const supportedDocumentsDir = path.join(__dirname, "../../data/test-files/ask-about-document")
const supportedDocumentsPaths = await getFilesPathInDirectory(supportedDocumentsDir)
const supportedDocuments = (await getFilesInDirectory(supportedDocumentsDir)).filter((item) => !item.includes(".DS"))

test.describe("Document Management", () => {
  test.beforeEach(async ({ homePage }) => {
    await homePage.navigate()
    await homePage.waitForPageLoad()
  })

  test.afterAll(async ({ request }) => {
    // Clean up all uploaded folders using stored auth token
    if (uploadedDocuments.length > 0) {
      const authToken = getBearerToken()
      await cleanupDocuments(request, uploadedDocuments, authToken)
      uploadedDocuments.length = 0
    }
  })

  for (const document of supportedDocuments) {
    test(`Upload single ${document.split(".")[1]} document`, async ({ documentsPage }) => {
      const documentPath = path.join(supportedDocumentsDir, document)

      // Navigate to Documents page
      await documentsPage.navigate()

      // Upload a pdf file
      await documentsPage.uploadFile(documentPath)

      // Verify the pdf file is uploaded successfully
      await documentsPage.verifyUploadProgressCompleted(1)
      await documentsPage.verifyDocumentsExists([document])
      uploadedDocuments.push(document)
    })
  }

  test("Upload multiple documents", async ({ documentsPage }) => {
    // Navigate to Documents page
    await documentsPage.navigate()

    // Upload a pdf file
    await documentsPage.uploadMultiFiles(supportedDocumentsPaths)

    // Verify supported files are uploaded successfully
    await documentsPage.verifyUploadProgressCompleted(supportedDocuments.length)
    await documentsPage.verifyDocumentsExists(supportedDocuments)

    for (const doc of supportedDocuments) {
      uploadedDocuments.push(doc)
    }
  })

  test("Upload unsupported format", async ({ documentsPage }) => {
    const zipFileName = "Test_zip.zip"
    const zipFilePath = path.join(__dirname, "../../data/test-files/document-management", zipFileName)
    const unsupportedFileExtension = [".zip"]

    // Navigate to Documents page
    await documentsPage.navigate()

    // Upload a zip file
    await documentsPage.uploadFile(zipFilePath)

    // Verify the zip file is rejected with a clear message
    await documentsPage.verifyUploadFilesAreSkipped(1, unsupportedFileExtension)
  })

  test("Upload Folder With Mixed Supported/Unsupported Files", async ({ documentsPage }) => {
    const testFolderName = "document-management"
    const testFolderPath = path.join(__dirname, "../../data/test-files", testFolderName)
    const skippedCount = 1
    const unsupportedFileExtensions = [".zip"]

    // Navigate to Documents page
    await documentsPage.navigate()

    // Upload a folder with mixed file types
    // Mixed Supported(ie: .pdf, .tc) and
    // Unsupported Files (ie: .exe, .zip..)
    await documentsPage.uploadFolder(testFolderPath)

    // Verify unsupported files are rejected with a clear message
    await documentsPage.verifyUploadFilesAreSkipped(skippedCount, unsupportedFileExtensions)

    // Verify supported files are uploaded successfully
    await documentsPage.verifyUploadProgressCompleted(1)
    uploadedDocuments.push(testFolderName)
  })
})
