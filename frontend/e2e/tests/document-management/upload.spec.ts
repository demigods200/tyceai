import path from "node:path"
import { fileURLToPath } from "node:url"
import { cleanupDocuments, getBearerToken } from "e2e/utils/api-helpers"
import { INGESTION_LARGE_TIMEOUT, INGESTION_MEDIUM_TIMEOUT, UPLOAD_MEDIUM_TIMEOUT } from "e2e/utils/enums"
import { getFilesInDirectory, getFilesPathInDirectory } from "e2e/utils/files-helpers"

import { test } from "../../fixtures/pages"
import { CRITICAL, DOCUMENT_MANAGEMENT, HIGH, MEDIUM, REGRESSION } from "../../utils/test-groups"

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const supportedDocumentsDir = path.join(__dirname, "../../data/test-files/document-management/supported_folder")
const supportedDocumentsPaths = await getFilesPathInDirectory(supportedDocumentsDir)
const supportedDocuments = await getFilesInDirectory(supportedDocumentsDir)

test.describe("Document Management - Upload - Sync tests", () => {
  test.describe.configure({ mode: "serial" })
  const uploadedDocuments: string[] = []

  test.beforeEach(async ({ homePage }) => {
    await homePage.navigate()
    await homePage.waitForPageLoad()
  })

  test.afterEach(async ({ request }) => {
    // Clean up uploaded documents after each test to ensure cleanup even if tests fail
    if (uploadedDocuments.length > 0) {
      try {
        const authToken = getBearerToken()
        await cleanupDocuments(request, uploadedDocuments, authToken)
        uploadedDocuments.length = 0
      } catch (error) {
        console.error("Cleanup failed:", error)
      }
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
        uploadedDocuments.push(documentsPage.validateDocumentFileName(document))

        // Navigate to Documents page
        await documentsPage.navigatePersonalDocuments()

        // Upload a supported file
        await documentsPage.uploadFile(documentPath)

        // Verify the supported file is uploaded successfully
        await documentsPage.verifyUploadProgressCompleted(1)
        await documentsPage.verifyIngestionProgressCompletedForDocument(
          documentsPage.validateDocumentFileName(document),
        )

        await documentsPage.verifyDocumentsExists([document])
      },
    )
  }

  test("Upload multiple documents", { tag: [REGRESSION, DOCUMENT_MANAGEMENT, HIGH] }, async ({ documentsPage }) => {
    // Navigate to Documents page
    await documentsPage.navigatePersonalDocuments()

    // Upload multiple files
    await documentsPage.uploadMultiFiles(supportedDocumentsPaths)

    // Verify (supported) multiple files are uploaded successfully
    await documentsPage.verifyUploadProgressCompleted(supportedDocuments.length, UPLOAD_MEDIUM_TIMEOUT)

    // Verify ingestion progress is completed for all documents
    await documentsPage.verifyIngestionProgressCompletedForMultipleDocuments(INGESTION_MEDIUM_TIMEOUT)
    for (const doc of supportedDocuments) {
      uploadedDocuments.push(documentsPage.validateDocumentFileName(doc))
      await documentsPage.verifyDocumentsExists([doc])
    }
  })
})

test.describe("Document Management - Upload - Async tests", () => {
  const uploadedDocuments: string[] = []

  test.beforeEach(async ({ homePage }) => {
    await homePage.navigate()
    await homePage.waitForPageLoad()
  })

  test.afterEach(async ({ request }) => {
    // Clean up uploaded documents after each test to ensure cleanup even if tests fail
    if (uploadedDocuments.length > 0) {
      try {
        const authToken = getBearerToken()
        await cleanupDocuments(request, uploadedDocuments, authToken)
        uploadedDocuments.length = 0
      } catch (error) {
        console.error("Cleanup failed:", error)
      }
    }
  })

  // TODO: This test randomly fails with timeout error, need further investigation
  test.skip(
    "Upload a large document in size,",
    { tag: [REGRESSION, DOCUMENT_MANAGEMENT, MEDIUM] },
    async ({ documentsPage }) => {
      const largeFileName = "Test_large_file_document.pdf"
      const largeFilePath = path.join(__dirname, "../../data/test-files/ask-about-document", largeFileName)
      uploadedDocuments.push(largeFileName)
      // Set timeout for large file document upload tests
      test.setTimeout(10 * 60 * 1000)

      // Navigate to Documents page
      await documentsPage.navigatePersonalDocuments()

      // Upload the large downloaded document
      await documentsPage.uploadFile(largeFilePath)

      // Verify the large document is uploaded successfully
      await documentsPage.verifyUploadProgressCompleted(1, UPLOAD_MEDIUM_TIMEOUT)
      await documentsPage.verifyDocumentsExists([largeFileName])
      await documentsPage.verifyIngestionProgressCompletedForDocument(largeFileName, INGESTION_LARGE_TIMEOUT)
    },
  )

  // TODO: This test randomly fails with timeout error, need further investigation
  test.skip(
    "Upload a long document by number of pages",
    { tag: [REGRESSION, DOCUMENT_MANAGEMENT, MEDIUM] },
    async ({ documentsPage }) => {
      const longDocumentFileName = "Test_long_pages_document.pdf"
      const longDocumentFilePath = path.join(
        __dirname,
        "../../data/test-files/ask-about-document",
        longDocumentFileName,
      )
      uploadedDocuments.push(longDocumentFileName)
      // Set timeout for long file document upload tests
      test.setTimeout(10 * 60 * 1000)

      // Navigate to Documents page
      await documentsPage.navigatePersonalDocuments()

      // Upload a long document file
      await documentsPage.uploadFile(longDocumentFilePath)

      // Verify the long document file is uploaded successfully
      await documentsPage.verifyUploadProgressCompleted(1)
      await documentsPage.verifyIngestionProgressCompletedForDocument(longDocumentFileName, INGESTION_LARGE_TIMEOUT)
    },
  )

  test("Upload unsupported format", { tag: [REGRESSION, DOCUMENT_MANAGEMENT, MEDIUM] }, async ({ documentsPage }) => {
    const zipFileName = "Test_zip.zip"
    const zipFilePath = path.join(
      __dirname,
      "../../data/test-files/document-management/mixed_supported_unsupported_folder",
      zipFileName,
    )
    const unsupportedFileExtension = [".zip"]

    // Navigate to Documents page
    await documentsPage.navigatePersonalDocuments()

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
      uploadedDocuments.push(testFolderName)

      // Navigate to Documents page
      await documentsPage.navigatePersonalDocuments()

      // Upload a folder with mixed file types
      // Mixed Supported(ie: .pdf, .tc) and
      // Unsupported Files (ie: .exe, .zip..)
      await documentsPage.uploadFolder(testFolderPath)

      // Verify unsupported files are rejected with a clear message
      await documentsPage.verifyUploadFilesAreSkipped(skippedCount, unsupportedFileExtensions)

      // Verify supported files are uploaded successfully
      await documentsPage.verifyUploadProgressCompleted(1)
      await documentsPage.verifyIngestionProgressCompletedInFolder(testFolderName, INGESTION_LARGE_TIMEOUT)
    },
  )

  test("Upload Nested Folder", { tag: [REGRESSION, DOCUMENT_MANAGEMENT, HIGH] }, async ({ documentsPage }) => {
    const testFolderName = "nested_folder"
    const testFolderPath = path.join(__dirname, "../../data/test-files/document-management", testFolderName)
    uploadedDocuments.push(testFolderName)

    // Navigate to Documents page
    await documentsPage.navigatePersonalDocuments()

    // Upload a folder with nested folders and files
    await documentsPage.uploadFolder(testFolderPath)

    // Verify nested folders are uploaded successfully
    await documentsPage.verifyUploadProgressCompleted(1)
    await documentsPage.verifyIngestionProgressCompletedInFolder(testFolderName, INGESTION_LARGE_TIMEOUT)
  })

  test(
    "Upload file with reduced file size",
    { tag: [REGRESSION, DOCUMENT_MANAGEMENT, MEDIUM, "@debug"] },
    async ({ documentsPage, editorPage }) => {
      const originalFileName = "GHG_Assessment_RFP Questionnaire.docx"
      const originalFilePath = path.join(__dirname, "../../data/test-files", originalFileName)
      uploadedDocuments.push(documentsPage.validateDocumentFileName(originalFileName))

      // Navigate to Documents page
      await documentsPage.navigatePersonalDocuments()

      // Upload the original file
      await documentsPage.uploadFile(originalFilePath)

      // Verify the file is uploaded successfully
      await documentsPage.verifyUploadProgressCompleted(1)
      await documentsPage.verifyIngestionProgressCompletedForDocument(
        documentsPage.validateDocumentFileName(originalFileName),
      )

      // Open the newly uploaded document
      await documentsPage.chooseDocument(documentsPage.validateDocumentFileName(originalFileName))
      await editorPage.waitForPageLoad()

      // Delete some content by selecting 3 lines down and pressing Delete
      await editorPage.selectLinesDown(3)
      await editorPage.deleteSelectedContent()

      // Download the file as .docx
      const download = await editorPage.exportFileFromMenu()
      const savedFileName = "downloaded_file.docx"
      const savedFilePath = path.join(__dirname, "../../data/test-files", savedFileName)
      await download.saveAs(savedFilePath)

      // Verify the file is exported successfully
      await editorPage.verifyExportingIsFinished()

      // Add the saved file to cleanup list
      uploadedDocuments.push(documentsPage.validateDocumentFileName(savedFileName))

      // Navigate to Documents page
      await documentsPage.navigatePersonalDocuments()

      // Upload the downloaded file using the saved path
      await documentsPage.uploadFile(savedFilePath)

      // Verify that file is uploaded successfully
      await documentsPage.verifyUploadProgressCompleted(1)
      await documentsPage.verifyIngestionProgressCompletedForDocument(
        documentsPage.validateDocumentFileName(savedFileName),
      )

      // Verify the file is uploaded successfully
      await documentsPage.verifyDocumentsExists([savedFileName])
    },
  )
})
