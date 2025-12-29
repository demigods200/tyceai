import { expect, test } from "../../fixtures/pages"

test.describe("Document Management - Document list", () => {
  test.beforeEach(async ({ homePage }) => {
    await homePage.navigate()
    await homePage.waitForPageLoad()
  })

  test("View document list", async ({ page, documentsPage }) => {
    // Navigate to Documents page
    await documentsPage.navigate()

    // Verify the document columns: 'Name', 'Last updated', 'File size'
    await documentsPage.verifyColumnHeadersAreVisible(["Name", "Last updated", "File size"])

    // Verify list of folders/files exist
    await documentsPage.verifyListOfFoldersFilesExist()
  })

  test("Sort documents by Name", async ({ page, documentsPage }) => {
    // Navigate to Documents page
    await documentsPage.navigate()

    // Wait for file list to load
    await documentsPage.waitListOfFoldersFilesLoaded()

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
  })

  test("Sort documents by Last Updated", async ({ page, documentsPage }) => {
    // Navigate to Documents page
    await documentsPage.navigate()

    // Wait for file list to load
    await documentsPage.waitListOfFoldersFilesLoaded()

    // Verify column header 'Last Updated' is visible
    await documentsPage.verifyColumnHeaderIsVisible("Last Updated")

    // Get initial order of document
    const initialDocuments = await documentsPage.getFileNames()

    // Click on 'Last Updated' column header to trigger sort
    await documentsPage.clickColumnHeader("Last Updated")

    // Get sorted order of document last updated
    const sortedDocuments = await documentsPage.getFileNames()

    // Verify that the order has changed (sort was applied)
    expect(sortedDocuments).not.toEqual(initialDocuments)
  })

  test("Folder/workspace navigation", async ({ page, documentsPage }) => {
    const folderName = "Tyce Sample Documents"

    // Navigate to Documents page
    await documentsPage.navigate()

    // Wait for folders/files list to load
    await documentsPage.waitListOfFoldersFilesLoaded()

    // Click 'Tyce Sample Documents' folder
    await documentsPage.clickFoldersFiles(folderName)

    // Wait for folders/files list to load
    await documentsPage.waitListOfFoldersFilesLoaded()

    // Navigate back
    await page.goBack()

    // Verify can navigate back
    await documentsPage.waitListOfFoldersFilesLoaded()
    await documentsPage.verifyDocumentsExists([folderName])
  })
})
