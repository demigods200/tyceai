import path from "node:path"
import { fileURLToPath } from "node:url"
import { cleanupDocuments, getBearerToken } from "e2e/utils/api-helpers"
import { CRITICAL, REGRESSION, TABS } from "e2e/utils/test-groups"

import { test } from "../../fixtures/pages"

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

// Track uploaded documents for cleanup
const createdDocuments: string[] = []

test.describe("Tabs", () => {
  test.beforeEach(async ({ homePage }) => {
    await homePage.navigate()
    await homePage.waitForPageLoad()
  })

  test.afterEach(async ({ request }) => {
    // Clean up documents after each test to ensure cleanup even if tests fail
    if (createdDocuments.length > 0) {
      const authToken = getBearerToken()
      await cleanupDocuments(request, createdDocuments, authToken)
      createdDocuments.length = 0
    }
  })

  test("Import DOCX", { tag: [REGRESSION, TABS, CRITICAL] }, async ({ homePage, editorPage }) => {
    const testFileName = "Test_doc"
    const testFilePath = path.join(
      __dirname,
      "../../data/test-files/document-management/supported_folder/Test_doc.docx",
    )

    await homePage.createNewDocument()
    createdDocuments.push("New Document.tc")
    await editorPage.waitForPageLoad()

    // Open File menu
    await editorPage.clickFileMenu()
    await editorPage.clickImportButton()
    await editorPage.chooseImportDocxOption()

    // Choose file to upload
    await editorPage.docxFileInput.setInputFiles(testFilePath)

    // Verify the upload has finished and that the tab `testFileName.ct` is displayed.
    await editorPage.waitForPageLoad()
    createdDocuments.push(testFileName + ".tc")
    await editorPage.verifyCurrentActiveTabByName(testFileName)
  })

  test("Switch between tabs", { tag: [REGRESSION, TABS, CRITICAL] }, async ({ homePage, editorPage, page }) => {
    await homePage.createNewDocument()
    await editorPage.waitForPageLoad()

    // Rename first tab to Doc1
    await editorPage.renameCurrentTab("Doc1")
    await editorPage.verifyCurrentActiveTabByName("Doc1")
    createdDocuments.push("Doc1.tc")

    // Add and rename second tab to Doc2
    await editorPage.addNewTab()
    await editorPage.renameCurrentTab("Doc2")
    await editorPage.verifyCurrentActiveTabByName("Doc2")
    createdDocuments.push("Doc2.tc")

    // Switch back to first tab and verify
    await editorPage.switchToTabByName("Doc1")
    await editorPage.verifyCurrentActiveTabByName("Doc1")
  })

  test("Close Tab, Close All, Close Other", { tag: [REGRESSION, TABS, CRITICAL] }, async ({ homePage, editorPage }) => {
    await homePage.createNewDocument()
    createdDocuments.push("New Document.tc")
    await editorPage.waitForPageLoad()

    // Initial tab count should be
    await editorPage.verifyNumberOfOpenedTab(1)

    // Add a new tab
    await editorPage.addNewTab()
    await editorPage.verifyNumberOfOpenedTab(2)

    // Close current tab and verify count
    await editorPage.closeTab()
    await editorPage.verifyNumberOfOpenedTab(1)

    // Add two new tabs
    await editorPage.addNewTab()
    await editorPage.addNewTab()
    await editorPage.verifyNumberOfOpenedTab(3)

    // Close other tabs and verify only one remains
    await editorPage.closeOtherTabs()
    await editorPage.verifyNumberOfOpenedTab(1)

    // Close all tabs and verify none remain
    await editorPage.closeAll()
    await editorPage.verifyNoOpenedTab()
  })
})
