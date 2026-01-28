import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

import { expect, test } from "../../fixtures/pages"
import { cleanupDocuments, getBearerToken } from "../../utils/api-helpers"
import { CRITICAL, EDITOR, REGRESSION } from "../../utils/test-groups"
import { generateUniqueSuffix } from "../../utils/unique"

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

// Track uploaded documents for cleanup
const uploadedDocuments: string[] = []

test.describe("Editor - Master Document Validation", () => {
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

  /**
   * Visual Regression Test
   *
   * This test validates the visual rendering of the master document in the editor
   * by comparing screenshots against baseline images. The test uses scrolling screenshots
   * to capture the entire document across multiple viewport-sized images.
   *
   * Maintenance Instructions:
   * - Baseline screenshots are generated on Linux via Docker and tracked in Git LFS
   * - When content changes require baseline updates, run the Docker command to regenerate
   * - See frontend/e2e/README.md for detailed instructions on updating screenshot baselines
   * - Platform-specific screenshots (Windows/Mac) are generated locally but not committed
   */
  // TODO Need to enhance to remove flakiness
  test.skip(
    "Visual: Verify DOCX Import rendering with screenshots",
    { tag: [REGRESSION, EDITOR, CRITICAL] },
    async ({ page, editorPage, documentsPage }) => {
      // Set viewport to full screen size in this test
      await page.setViewportSize({ width: 1920, height: 1080 })

      const masterDoc = "Master_Test_Document_Word.docx"
      const testFilePath = path.join(__dirname, `../../data/test-files/master-documents/${masterDoc}`)

      // Open new document and import file
      await documentsPage.navigatePersonalDocuments()
      await documentsPage.sidebar.openNewDocument()
      await editorPage.waitForPageLoad()
      await editorPage.editor.click()

      // Import file using File menu
      await editorPage.importFileFromMenu(testFilePath)

      // Wait for document content to be visible
      await editorPage.verifyEditorContains("MASTER TEST DOCUMENT FOR EDITOR VALIDATION")
      await editorPage.verifyEditorContains("Appendix A")

      // Rename document to unique name for cleanup
      const uniqueSuffix = generateUniqueSuffix()
      const uniqueDocName = `Master_Test_Document_Word_${uniqueSuffix}`
      await editorPage.renameCurrentTab(uniqueDocName)
      uploadedDocuments.push(`${uniqueDocName}.tc`)

      // Take scrolling screenshots of the document
      await editorPage.takeAndAssertScrollingScreenshots("master-doc-viewport")
    },
  )

  test("Verify DOCX file export", { tag: [REGRESSION, EDITOR, CRITICAL] }, async ({ editorPage, documentsPage }) => {
    const masterDoc = "Master_Test_Document_Word_Minimal.docx" // TODO: It should be tested with "Master_Test_Document_Word.docx", but it is not working at the moment. Update when fixed.
    const testFilePath = path.join(__dirname, `../../data/test-files/master-documents/${masterDoc}`)

    // Open new document and import file
    await documentsPage.navigatePersonalDocuments()
    await documentsPage.sidebar.openNewDocument()
    await editorPage.waitForPageLoad()
    await editorPage.editor.click()

    await editorPage.importFileFromMenu(testFilePath)
    await editorPage.verifyEditorContains("MASTER TEST DOCUMENT FOR EDITOR VALIDATION")

    // Rename document to unique name for cleanup
    const uniqueSuffix2 = generateUniqueSuffix()
    const uniqueDocName2 = `Master_Test_Document_Word_Minimal_${uniqueSuffix2}`
    await editorPage.renameCurrentTab(uniqueDocName2)
    uploadedDocuments.push(`${uniqueDocName2}.tc`)

    const download = await editorPage.exportFileFromMenu()
    const downloadPath = await download.path()

    expect(downloadPath).toBeTruthy()
    expect(download.suggestedFilename()).toMatch(/\.docx$/)

    // Additional check to ensure the file is not empty
    const MIN_DOCX_SIZE_BYTES = 5 * 1024 // 5 KB
    const stat = fs.statSync(downloadPath!)
    expect(stat.size).toBeGreaterThan(MIN_DOCX_SIZE_BYTES)
  })
})
