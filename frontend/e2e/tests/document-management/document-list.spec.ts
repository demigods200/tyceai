import { expect, test } from "../../fixtures/pages"
import { DOCUMENT_MANAGEMENT, HIGH, MEDIUM, REGRESSION } from "../../utils/test-groups"
import { generateUniqueSuffix } from "../../utils/unique"

test.describe("Document Management - Document list", () => {
  test.beforeEach(async ({ homePage }) => {
    await homePage.navigate()
    await homePage.waitForPageLoad()
  })

  test("View document list", { tag: [REGRESSION, DOCUMENT_MANAGEMENT, HIGH] }, async ({ page, documentsPage }) => {
    // Navigate to Documents page
    await documentsPage.navigatePersonalDocuments()

    // Verify the document columns: 'Name', 'Last updated', 'File size'
    await documentsPage.verifyColumnHeadersAreVisible(["Name", "Last updated", "File size"])

    // Verify list of folders/files exist
    await documentsPage.verifyListOfDocumentsExist()
  })

  test(
    "Sort documents by Name",
    { tag: [REGRESSION, DOCUMENT_MANAGEMENT, MEDIUM] },
    async ({ page, documentsPage }) => {
      // Navigate to Documents page
      await documentsPage.navigatePersonalDocuments()

      // Wait for file list to load
      await documentsPage.waitDocumentsLoaded()

      // Verify column header 'Name' is visible
      await documentsPage.verifyColumnHeaderIsVisible("Name")

      // Get initial order of document
      const initialDocuments = await documentsPage.getFileNames()

      // Click on 'Name' column header to trigger sort
      await documentsPage.clickColumnHeader("Name")

      // Get sorted order of documents
      const sortedDocuments = await documentsPage.getFileNames()

      // Verify that the order has changed (sort was applied)
      expect(sortedDocuments).not.toEqual(initialDocuments)
    },
  )

  test(
    "Sort documents by Last Updated",
    { tag: [REGRESSION, DOCUMENT_MANAGEMENT, MEDIUM] },
    async ({ page, documentsPage }) => {
      // Navigate to Documents page
      await documentsPage.navigatePersonalDocuments()

      // Wait for file list to load
      await documentsPage.waitDocumentsLoaded()

      // Verify column header 'Last Updated' is visible
      await documentsPage.verifyColumnHeaderIsVisible("Last updated")

      // Get initial order of document
      const initialDocuments = await documentsPage.getFileNames()

      // Click on 'Last Updated' column header to trigger sort
      await documentsPage.clickColumnHeader("Last updated")

      // Get sorted order of document last updated
      const sortedDocuments = await documentsPage.getFileNames()

      // Verify that the order has changed (sort was applied)
      expect(sortedDocuments).not.toEqual(initialDocuments)
    },
  )

  test(
    "Folder/workspace navigation",
    { tag: [REGRESSION, DOCUMENT_MANAGEMENT, HIGH] },
    async ({ page, documentsPage }) => {
      const folderName = "Tyce Sample Documents"

      // Navigate to Documents page
      await documentsPage.navigatePersonalDocuments()

      // Wait for folders/files list to load
      await documentsPage.waitDocumentsLoaded()

      // Click 'Tyce Sample Documents' folder
      await documentsPage.chooseDocument(folderName)

      // Wait for folders/files list to load
      await documentsPage.waitDocumentsLoaded()

      // Verify navigation to 'Tyce Sample Documents' folder is successful
      await documentsPage.verifyDocumentsDoNotExist([folderName])

      // Navigate back
      await page.goBack()

      // Verify can navigate back
      await documentsPage.waitDocumentsLoaded()
      await documentsPage.verifyDocumentsExists([folderName])
    },
  )

  test(
    "Search documents",
    { tag: [REGRESSION, DOCUMENT_MANAGEMENT, MEDIUM] },
    async ({ documentsPage, editorPage }) => {
      const documentName = "Tyce - Presentation"

      // Navigate to Documents page
      await documentsPage.navigatePersonalDocuments()

      // Click Search icon
      await documentsPage.clickSearchButton()

      // Fill in search input
      await documentsPage.fillSearchInput(documentName)

      // Wait for documents list to load
      await documentsPage.waitDocumentsLoaded()

      // Verify document 'Tyce - Presentation' exist
      await documentsPage.verifyDocumentsExists([documentName])

      // Choose document 'Tyce - Presentation'
      await documentsPage.chooseDocument(documentName)

      // Verify current active tab by name
      await editorPage.verifyCurrentActiveTabByName(documentName, ".pdf")
    },
  )

  test("Document context menu options", { tag: [REGRESSION, DOCUMENT_MANAGEMENT, HIGH] }, async ({ documentsPage }) => {
    const documentName = "Tyce - Order Form"

    // Navigate to Documents page
    await documentsPage.navigatePersonalDocuments()

    // Click Search icon
    await documentsPage.clickSearchButton()

    // Fill in search input
    await documentsPage.fillSearchInput(documentName)

    // Wait for documents list to load
    await documentsPage.waitDocumentsLoaded()

    // Verify document 'Tyce - Order Form' exist
    await documentsPage.verifyDocumentsExists([documentName])

    // Click document options
    await documentsPage.clickDocumentOptions(documentName)

    // Verify document options are visible
    await documentsPage.verifyDocumentOptionsAreVisible(["Rename", "Move", "Make a Copy", "Download", "Delete"])
  })

  // Skipped because playwright actions are not working as expected, need further investigation
  test.skip("Rename document", { tag: [REGRESSION, DOCUMENT_MANAGEMENT, MEDIUM] }, async ({ documentsPage }) => {
    const documentName = "Rename document"

    // Navigate to Documents page
    await documentsPage.navigatePersonalDocuments()

    // Click Search icon
    await documentsPage.clickSearchButton()

    // Fill in search input
    await documentsPage.fillSearchInput(documentName)

    // Wait for documents with specific name to load
    await documentsPage.waitForSpecificDocument(documentName)

    // Get document name before rename
    const documentNameBeforeRename = (await documentsPage.getFileNames(documentName))[0]

    // Click Rename option
    await documentsPage.clickDocumentOption(documentNameBeforeRename, "Rename")

    // Generate new unique document name
    const uniqueSuffix = generateUniqueSuffix()
    const newDocumentName = `${documentName}_${uniqueSuffix}`

    // Verify Rename dialog is visible
    await documentsPage.verifyRenameDialogIsVisible()

    // Enter new document name
    await documentsPage.enterDocumentNameInput(newDocumentName)

    // Click Rename button
    await documentsPage.clickRenameButton()

    // Verify document is renamed successfully
    await documentsPage.verifyRenameDocumentSuccessfullyToastIsVisible()
    await documentsPage.verifyDocumentsExists([newDocumentName])
  })
})
