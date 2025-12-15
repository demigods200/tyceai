import path from "node:path"
import { fileURLToPath } from "node:url"
import { cleanupDocuments, getBearerToken } from "e2e/utils/api-helpers"
import { downloadFile, getFilesInDirectory, getFilesPathInDirectory, removeDownloadDir } from "e2e/utils/files-helpers"

import { test } from "../../fixtures/pages"

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

// Track uploaded documents for cleanup
const uploadedDocuments: string[] = []
const supportedDocumentsDir = path.join(__dirname, "../../data/test-files/ask-about-document")
const supportedDocumentsPaths = await getFilesPathInDirectory(supportedDocumentsDir)
const supportedDocuments = await getFilesInDirectory(supportedDocumentsDir)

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

  // Test uploading each supported document type individually
  // ie: .pdf, .docx, .txt, .xlsx, .pptx, .tc, .md
  for (const document of supportedDocuments) {
    test(`Upload single ${document.split(".")[1]} document`, async ({ documentsPage }) => {
      const documentPath = path.join(supportedDocumentsDir, document)

      // Navigate to Documents page
      await documentsPage.navigate()

      // Upload a supported file
      await documentsPage.uploadFile(documentPath)

      // Verify the supported file is uploaded successfully
      await documentsPage.verifyUploadProgressCompleted(1)
      await documentsPage.verifyDocumentsExists([document])
      uploadedDocuments.push(document)
    })
  }

  test("Upload a large document in size,", async ({ documentsPage, page }) => {
    // Set timeout to 8 minutes for this test only
    test.setTimeout(8 * 60 * 1000)

    const largeFileName = "Test_large_file_document_2.pdf"
    const downloadUrl = "https://github.com/sang-tyce/test_tyce/releases/download/1.0/" + largeFileName

    // Download file from URL using helper
    const largeFilePath = await downloadFile(downloadUrl)

    // Navigate to Documents page
    await documentsPage.navigate()

    // Upload the large downloaded document
    await documentsPage.uploadFile(largeFilePath)

    // Verify the large document is uploaded successfully
    await documentsPage.verifyUploadProgressCompleted(1)
    await documentsPage.verifyDocumentsExists([largeFileName])
    uploadedDocuments.push(largeFileName)

    // Clean up downloaded file after upload
    await removeDownloadDir()
  })

  test("Upload a long document by number of pages", async ({ documentsPage }) => {
    const longDocumentFileName = "Test_long_pages_document.pdf"
    const longDocumentFilePath = path.join(
      __dirname,
      "../../data/test-files/document-management/nested_folder/nested_within_folder",
      longDocumentFileName,
    )

    // Navigate to Documents page
    await documentsPage.navigate()

    // Upload a long document file
    await documentsPage.uploadFile(longDocumentFilePath)

    // Verify the long document file is uploaded successfully
    await documentsPage.verifyUploadProgressCompleted(1)
    uploadedDocuments.push(longDocumentFileName)
  })

  test("Upload multiple documents", async ({ documentsPage }) => {
    // Navigate to Documents page
    await documentsPage.navigate()

    // Upload multiple files
    await documentsPage.uploadMultiFiles(supportedDocumentsPaths)

    // Verify (supported) multiple files are uploaded successfully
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

  test("Upload Nested Folder", async ({ documentsPage }) => {
    const testFolderName = "nested_folder"
    const testFolderPath = path.join(__dirname, "../../data/test-files/document-management", testFolderName)

    // Navigate to Documents page
    await documentsPage.navigate()

    // Upload a folder with nested folders and files
    await documentsPage.uploadFolder(testFolderPath)

    // Verify nested folders are uploaded successfully
    await documentsPage.verifyUploadProgressCompleted(1)
    uploadedDocuments.push(testFolderName)
  })
})
