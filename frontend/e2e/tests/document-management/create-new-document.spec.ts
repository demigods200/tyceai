import { cleanupDocuments, getBearerToken } from "e2e/utils/api-helpers"

import { test } from "../../fixtures/pages"
import { CRITICAL, DOCUMENT_MANAGEMENT, HIGH, REGRESSION } from "../../utils/test-groups"

const createdDocuments: string[] = []
const newDocumentName = "New Document.tc"

test.describe("Document Management - Create a new document", () => {
  test.beforeEach(async ({ homePage }) => {
    await homePage.navigate()
    await homePage.waitForPageLoad()
  })

  test.afterEach(async ({ request }) => {
    // Clean up uploaded documents after each test to ensure cleanup even if tests fail
    if (createdDocuments.length > 0) {
      const authToken = getBearerToken()
      await cleanupDocuments(request, createdDocuments, authToken)
      createdDocuments.length = 0
    }
  })

  test("Create new folder", { tag: [REGRESSION, DOCUMENT_MANAGEMENT, HIGH] }, async ({ documentsPage }) => {
    const newFolderName = "Test automation folder"

    // Navigate to Documents page
    await documentsPage.navigatePersonalDocuments()

    // Click the New button on the top right
    await documentsPage.createNewFolder()

    // Verify the 'New folder' modal appears
    await documentsPage.verifyNewFolderModalAppears()

    // Enter 'Test automation folder' in the name input
    await documentsPage.enterFolderName(newFolderName)

    // Click the 'Create' button
    await documentsPage.clickCreateButton()

    // Verify 'Test automation folder' is created
    await documentsPage.verifyDocumentsExists([newFolderName])
    createdDocuments.push(newFolderName)
  })

  test(
    "Create new document from Documents page",
    { tag: [REGRESSION, DOCUMENT_MANAGEMENT, CRITICAL] },
    async ({ documentsPage }) => {
      // Navigate to Documents page
      await documentsPage.navigatePersonalDocuments()

      // Click the New button on the top right
      await documentsPage.createNewDocument()

      // Verify the new document is created with default name 'Untitled.tc'
      await documentsPage.verifyDocumentsExists([newDocumentName])
      createdDocuments.push(newDocumentName)
    },
  )

  test(
    "Create new document from Home page",
    { tag: [REGRESSION, DOCUMENT_MANAGEMENT, CRITICAL] },
    async ({ homePage, editorPage }) => {
      // From Home page, click the 'New document' button
      await homePage.createNewDocument()

      // Verify editor page loads with the new default name 'New Document.tc'
      await editorPage.waitForPageLoad()
      await editorPage.verifyCurrentActiveTabByName("New Document")
      createdDocuments.push(newDocumentName)
    },
  )

  test(
    "Create new document from Sidebar",
    { tag: [REGRESSION, DOCUMENT_MANAGEMENT, CRITICAL] },
    async ({ homePage, editorPage }) => {
      // From Home page, use Sidebar to create a new document
      await homePage.sidebar.openNewDocument()

      // Verify editor page loads with the new default name 'New Document.tc'
      await editorPage.waitForPageLoad()
      await editorPage.verifyCurrentActiveTabByName("New Document")
      createdDocuments.push(newDocumentName)
    },
  )
})
