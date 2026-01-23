import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

import { test } from "../../fixtures/pages"
import { cleanupDocuments, getBearerToken } from "../../utils/api-helpers"
import { EDITOR, MEDIUM, REGRESSION } from "../../utils/test-groups"
import { generateUniqueSuffix } from "../../utils/unique"

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const testText = "Automation Testing"

// Track uploaded documents for cleanup
const uploadedDocuments: string[] = []

test.describe("Editor - Master Document Formatting", () => {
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

  test(
    "Formatting on Master Document - Text formatting",
    { tag: [REGRESSION, EDITOR, MEDIUM] },
    async ({ homePage, editorPage }) => {
      // Click 'New document' from home page
      await homePage.createNewDocument()
      await editorPage.waitForPageLoad()

      // Rename document for cleanup
      const uniqueSuffix = generateUniqueSuffix()
      const uniqueDocName = `Formatting_Test_${uniqueSuffix}`
      await editorPage.renameCurrentTab(uniqueDocName)
      await editorPage.verifyCurrentActiveTabByName(uniqueDocName)
      uploadedDocuments.push(`${uniqueDocName}.tc`)

      // 1. Bold formatting
      await editorPage.typeInEditor(testText)
      await editorPage.selectLastTypedText(testText)
      await editorPage.applyBoldFromMenu()

      // 2. Italic formatting
      await editorPage.typeInEditor(testText)
      await editorPage.selectLastTypedText(testText)
      await editorPage.applyItalicFromMenu()

      // 3. Underline formatting
      await editorPage.typeInEditor(testText)
      await editorPage.selectLastTypedText(testText)
      await editorPage.applyUnderlineFromMenu()

      // 4. Strike-through formatting
      await editorPage.typeInEditor(testText)
      await editorPage.selectLastTypedText(testText)
      await editorPage.applyStrikethroughFromMenu()

      // 5. Superscript formatting
      await editorPage.typeInEditor(testText)
      await editorPage.selectLastTypedText(testText)
      await editorPage.applySuperscriptFromMenu()

      // 6. Subscript formatting
      await editorPage.typeInEditor(testText)
      await editorPage.selectLastTypedText(testText)
      await editorPage.applySubscriptFromMenu()

      // Verify all formatting styles exist
      // Bold formatting
      await editorPage.verifyFormattingTextExists(testText, "strong")
      // Italic formatting
      await editorPage.verifyFormattingTextExists(testText, "em")
      // Underline formatting
      await editorPage.verifyFormattingTextExists(testText, "u")
      // Strike-through formatting
      await editorPage.verifyFormattingTextExists(testText, "s")
      // Superscript formatting
      await editorPage.verifyFormattingTextExists(testText, "sup")
      // Subscript formatting
      await editorPage.verifyFormattingTextExists(testText, "sub")

      // Visual regression: Compare screenshot of editor with all formatting applied
      // Note: Baseline screenshots must be generated on Linux for CI compatibility,
      // For other OSes, please run with --update-snapshots first to generate the screenshots for the current OS.
      await editorPage.verifyEditorScreenshot("formatting-all-styles.png")
    },
  )

  test(
    "Formatting on Master Document - Paragraph formatting",
    { tag: [REGRESSION, EDITOR, MEDIUM] },
    async ({ homePage, editorPage }) => {
      // Click 'New document' from home page
      await homePage.createNewDocument()
      await editorPage.waitForPageLoad()

      // Rename document for cleanup
      const uniqueSuffix = generateUniqueSuffix()
      const uniqueDocName = `Formatting_Paragraph_${uniqueSuffix}`
      await editorPage.renameCurrentTab(uniqueDocName)
      await editorPage.verifyCurrentActiveTabByName(uniqueDocName)
      uploadedDocuments.push(`${uniqueDocName}.tc`)

      // 1. Heading 1 formatting
      await editorPage.typeInEditor(testText)
      await editorPage.selectLastTypedText(testText)
      await editorPage.applyParagraphStyleFromMenu("Heading 1")

      // 2. Heading 2 formatting
      await editorPage.typeInEditor(testText)
      await editorPage.selectLastTypedText(testText)
      await editorPage.applyParagraphStyleFromMenu("Heading 2")

      // 3. Heading 3 formatting
      await editorPage.typeInEditor(testText)
      await editorPage.selectLastTypedText(testText)
      await editorPage.applyParagraphStyleFromMenu("Heading 3")

      // 4. Heading 4 formatting
      await editorPage.typeInEditor(testText)
      await editorPage.selectLastTypedText(testText)
      await editorPage.applyParagraphStyleFromMenu("Heading 4")

      // 5. Heading 5 formatting
      await editorPage.typeInEditor(testText)
      await editorPage.selectLastTypedText(testText)
      await editorPage.applyParagraphStyleFromMenu("Heading 5")

      // 6. Heading 6 formatting
      await editorPage.typeInEditor(testText)
      await editorPage.selectLastTypedText(testText)
      await editorPage.applyParagraphStyleFromMenu("Heading 6")

      // 7. Paragraph formatting
      await editorPage.typeInEditor(testText)
      await editorPage.selectLastTypedText(testText)
      await editorPage.applyParagraphStyleFromMenu("Paragraph")

      // Verify all heading styles exist
      await editorPage.verifyParagraphStyleExists(testText, "h1")
      await editorPage.verifyParagraphStyleExists(testText, "h2")
      await editorPage.verifyParagraphStyleExists(testText, "h3")
      await editorPage.verifyParagraphStyleExists(testText, "h4")
      await editorPage.verifyParagraphStyleExists(testText, "h5")
      await editorPage.verifyParagraphStyleExists(testText, "h6")
      await editorPage.verifyParagraphStyleExists(testText, "p")

      // Visual regression: Compare screenshot of editor with all paragraph styles applied
      // Note: Baseline screenshots must be generated on Linux for CI compatibility,
      // for other OSes, please run with --update-snapshots first to generate the screenshots for the current OS.
      await editorPage.verifyEditorScreenshot("formatting-paragraph-styles.png")
    },
  )

  test(
    "Formatting on Master Document - Clear formatting",
    { tag: [REGRESSION, EDITOR, MEDIUM] },
    async ({ homePage, editorPage }) => {
      // Click 'New document' from home page
      await homePage.createNewDocument()
      await editorPage.waitForPageLoad()

      // Rename document for cleanup
      const uniqueSuffix = generateUniqueSuffix()
      const uniqueDocName = `Formatting_Clear_${uniqueSuffix}`
      await editorPage.renameCurrentTab(uniqueDocName)
      await editorPage.verifyCurrentActiveTabByName(uniqueDocName)
      uploadedDocuments.push(`${uniqueDocName}.tc`)

      // 1. Bold formatting
      await editorPage.typeInEditor(testText)
      await editorPage.selectLastTypedText(testText)
      await editorPage.applyBoldFromMenu()

      // 2. Italic formatting
      await editorPage.typeInEditor(testText)
      await editorPage.selectLastTypedText(testText)
      await editorPage.applyItalicFromMenu()

      // 3. Underline formatting
      await editorPage.typeInEditor(testText)
      await editorPage.selectLastTypedText(testText)
      await editorPage.applyUnderlineFromMenu()

      // Select all text
      await editorPage.selectAllText()

      // 4. Clear formatting
      await editorPage.applyClearFormattingFromMenu()

      // Verify all formatting styles are removed
      // Bold formatting
      await editorPage.verifyFormattingTextDoesNotExist(testText, "strong")
      // Italic formatting
      await editorPage.verifyFormattingTextDoesNotExist(testText, "em")
      // Underline formatting
      await editorPage.verifyFormattingTextDoesNotExist(testText, "u")

      // Visual regression: Compare screenshot of editor with clear formatting applied
      // Note: Baseline screenshots must be generated on Linux for CI compatibility,
      // for other OSes, please run with --update-snapshots first to generate the screenshots for the current OS.
      await editorPage.verifyEditorScreenshot("formatting-clear-formatting.png")
    },
  )

  test(
    "Formatting on Master Document - Alignment formatting",
    { tag: [REGRESSION, EDITOR, MEDIUM] },
    async ({ homePage, editorPage }) => {
      // Click 'New document' from home page
      await homePage.createNewDocument()
      await editorPage.waitForPageLoad()

      // Rename document for cleanup
      const uniqueSuffix = generateUniqueSuffix()
      const uniqueDocName = `Formatting_Alignment_${uniqueSuffix}`
      await editorPage.renameCurrentTab(uniqueDocName)
      await editorPage.verifyCurrentActiveTabByName(uniqueDocName)
      uploadedDocuments.push(`${uniqueDocName}.tc`)

      // 1. Align left formatting
      await editorPage.typeInEditor(testText)
      await editorPage.applyAlignmentFromMenu("Left")

      // 2. Align center formatting
      await editorPage.pressEnterOnEditor()
      await editorPage.typeInEditor(testText)
      await editorPage.applyAlignmentFromMenu("Center")

      // 3. Align right formatting
      await editorPage.pressEnterOnEditor()
      await editorPage.typeInEditor(testText)
      await editorPage.applyAlignmentFromMenu("Right")

      // 4. Align justify formatting
      await editorPage.pressEnterOnEditor()
      await editorPage.typeInEditor(testText)
      await editorPage.applyAlignmentFromMenu("Justify")

      // Verify all alignment styles exist
      await editorPage.verifyAlignmentStyleExists(testText, "left")
      await editorPage.verifyAlignmentStyleExists(testText, "center")
      await editorPage.verifyAlignmentStyleExists(testText, "right")
      await editorPage.verifyAlignmentStyleExists(testText, "justify")

      // Visual regression: Compare screenshot of editor with all alignment styles applied
      // Note: Baseline screenshots must be generated on Linux for CI compatibility,
      // for other OSes, please run with --update-snapshots first to generate the screenshots for the current OS.
      await editorPage.verifyEditorScreenshot("formatting-alignment-styles.png")
    },
  )

  test(
    "Formatting on Master Document - Bullet and numbering formatting",
    { tag: [REGRESSION, EDITOR, MEDIUM] },
    async ({ homePage, editorPage }) => {
      // Click 'New document' from home page
      await homePage.createNewDocument()
      await editorPage.waitForPageLoad()

      // Rename document for cleanup
      const uniqueSuffix = generateUniqueSuffix()
      const uniqueDocName = `Formatting_Bullet_Numbering_${uniqueSuffix}`
      await editorPage.renameCurrentTab(uniqueDocName)
      await editorPage.verifyCurrentActiveTabByName(uniqueDocName)
      uploadedDocuments.push(`${uniqueDocName}.tc`)

      // 1. Bullet formatting
      await editorPage.typeInEditor(testText)
      await editorPage.selectLastTypedText(testText)
      await editorPage.applyBulletFromMenu()

      // Escape from the list
      await editorPage.pressEnterOnEditor()

      // 2. Numbering formatting
      await editorPage.pressEnterOnEditor()
      await editorPage.typeInEditor(testText)
      await editorPage.selectLastTypedText(testText)
      await editorPage.applyNumberingFromMenu()

      // Visual regression: Compare screenshot of editor with all bullet and numbering styles applied
      // Note: Baseline screenshots must be generated on Linux for CI compatibility,
      // for other OSes, please run with --update-snapshots first to generate the screenshots for the current OS.
      await editorPage.verifyEditorScreenshot("formatting-bullet-numbering-styles.png")
    },
  )
})
