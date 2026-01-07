import path from "node:path"
import { fileURLToPath } from "node:url"
import { cleanupDocuments, getBearerToken } from "e2e/utils/api-helpers"
import { INGESTION_LARGE_TIMEOUT, INGESTION_MEDIUM_TIMEOUT, UPLOAD_MEDIUM_TIMEOUT } from "e2e/utils/enums"
import { getFilesInDirectory, getFilesPathInDirectory } from "e2e/utils/files-helpers"
import { CRITICAL, DOCUMENT_MANAGEMENT, HIGH, MEDIUM, REGRESSION } from "e2e/utils/test-groups"

import { test } from "../../fixtures/pages"

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

// Track uploaded documents for cleanup
const uploadedDocuments: string[] = []
const supportedDocumentsDir = path.join(__dirname, "../../data/test-files/document-management/supported_folder")
const supportedDocumentsPaths = await getFilesPathInDirectory(supportedDocumentsDir)
const supportedDocuments = await getFilesInDirectory(supportedDocumentsDir)
const testAutomationFolder = "Test automation folder"
const testAutomationFolder_2 = "Test automation folder 2"
const IS_EXACT_MATCH = true

test.describe("Document Management - Upload", () => {
  test.beforeEach(async ({ homePage }) => {
    await homePage.navigate()
    await homePage.waitForPageLoad()
  })

  test.afterEach(async ({ request }) => {
    // Clean up uploaded documents after each test to ensure cleanup even if tests fail
    if (uploadedDocuments.length > 0) {
      const authToken = getBearerToken()
      await cleanupDocuments(request, uploadedDocuments, authToken)
      uploadedDocuments.length = 0
    }
  })

  // Test uploading each supported document type individually
  // ie: .pdf, .docx, .txt, .xlsx, .pptx, .tc, .md
  for (const document of supportedDocuments) {
    const extension = document.split(".").pop() || ""
    const baseName = document.replace(/\.[^/.]+$/, "")

    test(
      `Upload single ${extension} document: ${baseName}`,
      { tag: [REGRESSION, DOCUMENT_MANAGEMENT, CRITICAL] },
      async ({ documentsPage }) => {
        const documentPath = path.join(supportedDocumentsDir, document)

        // Navigate to Documents page
        await documentsPage.navigate()

        // Upload a supported file
        await documentsPage.uploadFile(documentPath)

        // Verify the supported file is uploaded successfully
        await documentsPage.verifyUploadProgressCompleted(1)
        await documentsPage.verifyIngestionProgressCompleted()

        await documentsPage.verifyDocumentsExists([document])
        uploadedDocuments.push(documentsPage.validateDocumentFileName(document))
      },
    )
  }

  test(
    "Upload a large document in size,",
    { tag: [REGRESSION, DOCUMENT_MANAGEMENT, MEDIUM] },
    async ({ documentsPage }) => {
      const largeFileName = "Test_large_file_document.pdf"
      const largeFilePath = path.join(__dirname, "../../data/test-files/ask-about-document", largeFileName)

      // Set timeout for large file document upload tests
      test.setTimeout(600 * 1000)

      // Navigate to Documents page
      await documentsPage.navigate()

      // Navigate to the test automation folder
      await documentsPage.chooseDocument(testAutomationFolder, IS_EXACT_MATCH)

      // Upload the large downloaded document
      await documentsPage.uploadFile(largeFilePath)

      // Verify the large document is uploaded successfully
      await documentsPage.verifyUploadProgressCompleted(1, UPLOAD_MEDIUM_TIMEOUT)
      await documentsPage.verifyDocumentsExists([largeFileName])
      await documentsPage.verifyIngestionProgressCompleted(INGESTION_LARGE_TIMEOUT)
      uploadedDocuments.push(largeFileName)
    },
  )

  test(
    "Upload a long document by number of pages",
    { tag: [REGRESSION, DOCUMENT_MANAGEMENT, MEDIUM] },
    async ({ documentsPage }) => {
      const longDocumentFileName = "Test_long_pages_document.pdf"
      const longDocumentFilePath = path.join(
        __dirname,
        "../../data/test-files/document-management/nested_folder/nested_within_folder",
        longDocumentFileName,
      )
      // Set timeout for long file document upload tests
      test.setTimeout(600 * 1000)

      // Navigate to Documents page
      await documentsPage.navigate()

      // Navigate to the test automation folder
      await documentsPage.chooseDocument(testAutomationFolder_2, IS_EXACT_MATCH)

      // Upload a long document file
      await documentsPage.uploadFile(longDocumentFilePath)

      // Verify the long document file is uploaded successfully
      await documentsPage.verifyUploadProgressCompleted(1)
      await documentsPage.verifyIngestionProgressCompleted(INGESTION_MEDIUM_TIMEOUT)
      uploadedDocuments.push(longDocumentFileName)
    },
  )

  test("Upload multiple documents", { tag: [REGRESSION, DOCUMENT_MANAGEMENT, HIGH] }, async ({ documentsPage }) => {
    // Navigate to Documents page
    await documentsPage.navigate()

    // Upload multiple files
    await documentsPage.uploadMultiFiles(supportedDocumentsPaths)

    // Verify (supported) multiple files are uploaded successfully
    await documentsPage.verifyUploadProgressCompleted(supportedDocuments.length)
    await documentsPage.verifyIngestionProgressCompleted(INGESTION_MEDIUM_TIMEOUT)
    await documentsPage.verifyDocumentsExists(supportedDocuments)

    for (const doc of supportedDocuments) {
      uploadedDocuments.push(doc)
    }
  })

  test("Upload unsupported format", { tag: [REGRESSION, DOCUMENT_MANAGEMENT, MEDIUM] }, async ({ documentsPage }) => {
    const zipFileName = "Test_zip.zip"
    const zipFilePath = path.join(
      __dirname,
      "../../data/test-files/document-management/mixed_supported_unsupported_folder",
      zipFileName,
    )
    const unsupportedFileExtension = [".zip"]

    // Navigate to Documents page
    await documentsPage.navigate()

    // Upload a zip file
    await documentsPage.uploadFile(zipFilePath)

    // Verify the zip file is rejected with a clear message
    await documentsPage.verifyUploadFilesAreSkipped(1, unsupportedFileExtension)
  })

  test(
    "Upload Folder With Mixed Supported/Unsupported Files",
    { tag: [REGRESSION, DOCUMENT_MANAGEMENT, MEDIUM] },
    async ({ documentsPage }) => {
      const testFolderName = "mixed_supported_unsupported_folder"
      const testFolderPath = path.join(__dirname, "../../data/test-files/document-management", testFolderName)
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
      await documentsPage.verifyIngestionProgressCompletedInFolder(testFolderName, INGESTION_LARGE_TIMEOUT)
      uploadedDocuments.push(testFolderName)
    },
  )

  test("Upload Nested Folder", { tag: [REGRESSION, DOCUMENT_MANAGEMENT, HIGH] }, async ({ documentsPage }) => {
    const testFolderName = "nested_folder"
    const testFolderPath = path.join(__dirname, "../../data/test-files/document-management", testFolderName)

    // Navigate to Documents page
    await documentsPage.navigate()

    // Upload a folder with nested folders and files
    await documentsPage.uploadFolder(testFolderPath)

    // Verify nested folders are uploaded successfully
    await documentsPage.verifyUploadProgressCompleted(1)
    await documentsPage.verifyIngestionProgressCompletedInFolder(testFolderName, INGESTION_LARGE_TIMEOUT)
    uploadedDocuments.push(testFolderName)
  })
})
