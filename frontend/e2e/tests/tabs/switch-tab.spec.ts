import path from "node:path"
import { fileURLToPath } from "node:url"
import { test } from "../../fixtures/pages"
import { cleanupDocuments, getBearerToken } from "e2e/utils/api-helpers"

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

// Track uploaded documents for cleanup
const uploadedDocuments: string[] = []

test.describe("Tabs", () => {
  test.beforeEach(async ({ homePage }) => {
    await homePage.navigate()
    await homePage.waitForPageLoad()
  })

  test.afterAll(async ({ request }) => {
      // Clean up all documents using stored auth token
      if (uploadedDocuments.length > 0) {
        const authToken = getBearerToken()
        await cleanupDocuments(request, uploadedDocuments, authToken)
        uploadedDocuments.length = 0
      }
    })

  test("Import DOCX", async ({ homePage, editorPage }) => {
    const testFileName = "Test_doc"
    const testFilePath = path.join(__dirname, "../../data/test-files/Test_doc.docx")

    await homePage.createNewDocument()
    await editorPage.waitForPageLoad()

    // Open File menu
    await editorPage.clickFileMenu()
    await editorPage.clickImportButton()
    await editorPage.chooseImportDocxOption();

    // Choose file to upload
    await editorPage.docxFileInput.setInputFiles(testFilePath)

    // Verify the upload has finished and that the tab `testFileName.ct` is displayed.
    await editorPage.waitForPageLoad()
    uploadedDocuments.push(testFileName + ".tc")
    await editorPage.verifyCurrentActiveTabByName(testFileName)
  })

  test("Switch between tabs", async ({ homePage, editorPage }) => {
    await homePage.createNewDocument()
    await editorPage.waitForPageLoad()

    // Rename first tab to Doc1
    await editorPage.renameCurrentTab("Doc1")
    await editorPage.verifyCurrentActiveTabByName("Doc1")

    // Add and rename second tab to Doc2
    await editorPage.addNewTab()
    await editorPage.renameCurrentTab("Doc2")
    await editorPage.verifyCurrentActiveTabByName("Doc2")

    // Switch back to first tab and verify
    await editorPage.switchToTabByName("Doc1")
    await editorPage.verifyCurrentActiveTabByName("Doc1")
  })

  test("Close Tab, Close All, Close Other", async ({ homePage, editorPage }) => {
    await homePage.createNewDocument()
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
