import path from "node:path"
import { fileURLToPath } from "node:url"

import { test } from "../../fixtures/pages"
import { cleanupDocuments, getBearerToken } from "../../utils/api-helpers"

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

// Track uploaded documents for cleanup
const uploadedDocuments: string[] = []

test.describe("AI Chat - Generate", () => {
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

  test("Generate new document with auto-apply ON", async ({ homePage, workspacePage, editorPage }) => {
    // Open new chat workspace and enable auto-apply
    await homePage.sidebar.openNewChat()
    await workspacePage.waitForWorkspaceLoad()
    await workspacePage.chat.toggleAutoApply(true)

    // Generate new document via chat
    await workspacePage.chat.clickGenerate()
    await workspacePage.chat.sendMessage(
      "Create a site inspection report for the West Bridge Expansion project. Include weather conditions, safety observations, completed work, and delays.",
    )

    // Wait for document creation and accept suggestions
    await workspacePage.chat.verifyDocumentCreated()
    await editorPage.acceptAllSuggestions()

    // Verify document content
    await editorPage.verifyEditorContains("Site Inspection Report")
  })

  test("Generate new document with auto-apply OFF", async ({ homePage, workspacePage, editorPage }) => {
    // Open new chat workspace with auto-apply disabled
    await homePage.sidebar.openNewChat()
    await workspacePage.waitForWorkspaceLoad()
    await workspacePage.chat.toggleAutoApply(false)

    // Generate new document via chat
    await workspacePage.chat.clickGenerate()
    await workspacePage.chat.sendMessage(
      "Create a site inspection report for the West Bridge Expansion project. Include weather conditions, safety observations, completed work, and delays.",
    )

    // Wait for document creation and apply edits from chat manually
    await workspacePage.chat.verifyDocumentCreated()
    await workspacePage.chat.waitForResponseComplete()
    await workspacePage.chat.applyEdits()

    await editorPage.acceptAllSuggestions()

    // Verify document content
    await editorPage.verifyEditorContains("Site Inspection Report")
  })

  test("Edit existing RFP document with auto-apply ON", async ({
    homePage,
    documentsPage,
    workspacePage,
    editorPage,
  }) => {
    // Upload and prepare RFP document
    const rfpDocument = "Data_Migration_RFP_Questionnaire.docx"
    const testFilePath = path.join(__dirname, `../../data/test-files/${rfpDocument}`)

    await documentsPage.navigate()
    await documentsPage.uploadFile(testFilePath)
    await documentsPage.closeUploadNotification()

    const uploadedDocName = rfpDocument.replace(".docx", ".tc")
    await documentsPage.waitForNewlyUploadedFile(uploadedDocName)

    const uniqueDocName = await documentsPage.renameFileWithUniqueSuffix(uploadedDocName)
    uploadedDocuments.push(uniqueDocName)

    // Setup workspace with documents
    await homePage.sidebar.openNewChat()
    await workspacePage.waitForWorkspaceLoad()
    await workspacePage.selectBothMode()

    await workspacePage.chat.addDocumentToChat(uniqueDocName)
    await workspacePage.chat.openAttachedDocument(uniqueDocName)
    await editorPage.verifyEditorContains("Request for Proposal (RFP) Questionnaire")

    await workspacePage.chat.addDocumentToChat("Citibank meeting notes.tc")

    // Enable Generate mode and auto-apply
    await workspacePage.chat.clickGenerate()
    await workspacePage.chat.toggleAutoApply(true)

    // Select prompt and execute
    await workspacePage.chat.openPrompts()
    await workspacePage.chat.selectPrompt("P Generate RFP Answers draft")
    await workspacePage.chat.clickSend()

    // Capture original content before AI edits
    const originalContent = await editorPage.getEditorContent()

    // Wait for AI completion and verify outcomes
    await workspacePage.chat.waitForResponseComplete()
    await workspacePage.chat.verifyDocumentEdited(uniqueDocName)

    // Accept suggestions and verify content was added
    await editorPage.acceptAllSuggestions()

    // Verify document structure preserved
    await editorPage.verifyEditorContains("Request for Proposal (RFP) Questionnaire")
    await editorPage.verifyEditorContains("Section 1: General Company Information")
    await editorPage.verifyEditorContains("Section 2: Project Understanding and Approach")

    // Verify content increased (answers were added)
    await editorPage.verifyContentIncreased(originalContent!)

    // Verify specific answers added across multiple sections
    // Section 1 answers
    await editorPage.verifyEditorContains(/specialized.*consultancy/i)
    await editorPage.verifyEditorContains(/ISO 27001|SOC 2/i)
    await editorPage.verifyEditorContains(/Google Cloud/i)

    // Section 2+ answers (verify not just Section 1)
    await editorPage.verifyEditorContains(/migration strategy|phased|cutover/i)
    await editorPage.verifyEditorContains(/500 applications|cloud migration/i)

    // Verify original questions still exist (not deleted)
    await editorPage.verifyEditorContains("1.1. Provide a brief overview of your company")
    await editorPage.verifyEditorContains("2.1. Describe your understanding of the project goals")
  })
})
