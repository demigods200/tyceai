import path from "node:path"
import { fileURLToPath } from "node:url"

import { test } from "../../fixtures/pages"
import { cleanupDocuments, getBearerToken } from "../../utils/api-helpers"
import { AI_CHAT, CRITICAL, HIGH } from "../../utils/test-groups"

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

// Track uploaded documents for cleanup
const uploadedDocuments: string[] = []

test.describe("AI Chat - Generate", () => {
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
    "Generate new document with auto-apply ON",
    { tag: [AI_CHAT, CRITICAL] },
    async ({ homePage, workspacePage, editorPage }) => {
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
    },
  )

  test(
    "Generate new document with auto-apply OFF",
    { tag: [AI_CHAT, HIGH] },
    async ({ homePage, workspacePage, editorPage }) => {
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
    },
  )

  test(
    "Edit existing RFP document with auto-apply ON",
    { tag: [AI_CHAT, CRITICAL] },
    async ({ homePage, documentsPage, workspacePage, editorPage }) => {
      // Upload and prepare RFP document
      const rfpDocument = "Data_Migration_RFP_Questionnaire.docx"
      const testFilePath = path.join(__dirname, `../../data/test-files/${rfpDocument}`)

      await documentsPage.navigatePersonalDocuments()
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

      // Capture original content before AI edits
      const originalContent = await editorPage.getEditorContent()

      // Select prompt and execute
      await workspacePage.chat.openPrompts()
      await workspacePage.promptDialog.selectPrompt("P Generate RFP Answers draft")
      await workspacePage.chat.clickSend()

      // Wait for AI completion and verify outcomes
      await workspacePage.chat.waitForResponseComplete(120000)
      await workspacePage.chat.verifyDocumentEdited(uniqueDocName)

      // Accept suggestions and verify content was added
      await editorPage.acceptAllSuggestions()

      // Verify document structure preserved
      await editorPage.verifyEditorContains("Request for Proposal (RFP) Questionnaire")
      await editorPage.verifyEditorContains("Section 1: General Company Information")
      await editorPage.verifyEditorContains("Section 2: Project Understanding and Approach")

      // Verify content increased (answers were added)
      await editorPage.verifyContentIncreased(originalContent!)

      // Verify AI added relevant content (generic checks for AI-generated responses)
      // Check for company/certification keywords (Section 1 topics)
      await editorPage.verifyEditorContains(/company|firm|organization/i)
      await editorPage.verifyEditorContains(/ISO|SOC|certif/i)
      await editorPage.verifyEditorContains(/cloud|Google|migration/i)

      // Check for project approach keywords (Section 2+ topics)
      await editorPage.verifyEditorContains(/strategy|approach|phase/i)
      await editorPage.verifyEditorContains(/application|workload|data/i)

      // Verify original questions still exist (not deleted)
      await editorPage.verifyEditorContains("1.1. Provide a brief overview of your company")
      await editorPage.verifyEditorContains("2.1. Describe your understanding of the project goals")
    },
  )

  test(
    "Multiple sequential edits with auto-apply ON",
    { tag: [AI_CHAT, CRITICAL] },
    async ({ homePage, documentsPage, workspacePage, editorPage }) => {
      // Upload and prepare GHG RFP document
      const rfpDocument = "GHG_Assessment_RFP Questionnaire.docx"
      const testFilePath = path.join(__dirname, `../../data/test-files/${rfpDocument}`)

      await documentsPage.navigatePersonalDocuments()
      await documentsPage.uploadFile(testFilePath)
      await documentsPage.closeUploadNotification()

      const uploadedDocName = rfpDocument.replace(".docx", ".tc")
      await documentsPage.waitForNewlyUploadedFile(uploadedDocName)

      const uniqueDocName = await documentsPage.renameFileWithUniqueSuffix(uploadedDocName)
      uploadedDocuments.push(uniqueDocName)

      // Setup workspace
      await homePage.sidebar.openNewChat()
      await workspacePage.waitForWorkspaceLoad()
      await workspacePage.selectBothMode()

      await workspacePage.chat.addDocumentToChat(uniqueDocName)
      await workspacePage.chat.openAttachedDocument(uniqueDocName)
      await editorPage.verifyEditorContains("Greenhouse Gas")

      // Enable Generate mode and auto-apply
      await workspacePage.chat.clickGenerate()
      await workspacePage.chat.toggleAutoApply(true)

      // First edit: Add content to Section 4 - Proposal Requirements
      const contentBeforeFirstEdit = await editorPage.getEditorContent()
      await workspacePage.chat.sendMessage("Add sample content to Section 4: Proposal Requirements")
      await workspacePage.chat.waitForResponseComplete()
      await workspacePage.chat.verifyDocumentEdited(uniqueDocName)
      await editorPage.acceptAllSuggestions()

      // Verify first edit applied
      await editorPage.verifyEditorContains(/firm overview|experience|methodology|work plan/i)
      await editorPage.verifyContentIncreased(contentBeforeFirstEdit!)

      // Second edit: Add content to Section 3 - Scope of Work
      const contentBeforeSecondEdit = await editorPage.getEditorContent()
      await workspacePage.chat.sendMessage("Add details to Section 3.1: GHG Inventory Development")
      await workspacePage.chat.waitForResponseComplete()
      await workspacePage.chat.verifyDocumentEdited(uniqueDocName)
      await editorPage.acceptAllSuggestions()

      // Verify second edit applied
      await editorPage.verifyEditorContains(/emission sources|data collection|scope 1|scope 2/i)
      await editorPage.verifyContentIncreased(contentBeforeSecondEdit!)

      // Third edit: Add timeline details to Section 6
      const contentBeforeThirdEdit = await editorPage.getEditorContent()
      await workspacePage.chat.sendMessage("Fill in sample dates for Section 6: Timeline table")
      await workspacePage.chat.waitForResponseComplete()
      await workspacePage.chat.verifyDocumentEdited(uniqueDocName)
      await editorPage.acceptAllSuggestions()

      // Verify third edit applied
      await editorPage.verifyEditorContains(/2024|2025|kickoff|deadline/i)
      await editorPage.verifyContentIncreased(contentBeforeThirdEdit!)

      // Verify all original content preserved
      await editorPage.verifyEditorContains("Greenhouse Gas")
      await editorPage.verifyEditorContains("Proposal Requirements")
    },
  )

  test(
    "Multiple sequential edits with auto-apply OFF",
    { tag: [AI_CHAT, HIGH] },
    async ({ homePage, documentsPage, workspacePage, editorPage }) => {
      // Upload and prepare Climate RFP document
      const rfpDocument = "Climate_Adaptation__RFP Questionnaire.docx"
      const testFilePath = path.join(__dirname, `../../data/test-files/${rfpDocument}`)

      await documentsPage.navigatePersonalDocuments()
      await documentsPage.uploadFile(testFilePath)
      await documentsPage.closeUploadNotification()

      const uploadedDocName = rfpDocument.replace(".docx", ".tc")
      await documentsPage.waitForNewlyUploadedFile(uploadedDocName)

      const uniqueDocName = await documentsPage.renameFileWithUniqueSuffix(uploadedDocName)
      uploadedDocuments.push(uniqueDocName)

      // Setup workspace
      await homePage.sidebar.openNewChat()
      await workspacePage.waitForWorkspaceLoad()
      await workspacePage.selectBothMode()

      await workspacePage.chat.addDocumentToChat(uniqueDocName)
      await workspacePage.chat.openAttachedDocument(uniqueDocName)
      await editorPage.verifyEditorContains("Climate Change Adaptation Plan")

      // Enable Generate mode with auto-apply OFF
      await workspacePage.chat.clickGenerate()
      await workspacePage.chat.toggleAutoApply(false)

      // First edit: Add answers to Section 1 - Firm Overview
      await workspacePage.chat.sendMessage("Add sample answers to Section 1: Firm Overview and Experience")
      const contentAfterFirstEdit = await editorPage.getEditorContent()
      await workspacePage.chat.waitForResponseComplete()
      await workspacePage.chat.verifyDocumentEdited(uniqueDocName)
      await workspacePage.chat.applyEdits()
      await editorPage.acceptAllSuggestions()

      // Verify first edit applied
      await editorPage.verifyEditorContains(/climate science|urban planning|climate risk/i)
      await editorPage.verifyContentIncreased(contentAfterFirstEdit!)

      // Second edit: Add answers to Section 2 - Project Understanding
      await workspacePage.chat.sendMessage("Add answers to Section 2: Project Understanding")
      const contentAfterSecondEdit = await editorPage.getEditorContent()
      await workspacePage.chat.waitForResponseComplete()
      await workspacePage.chat.verifyDocumentEdited(uniqueDocName)
      await workspacePage.chat.applyEdits()
      await editorPage.acceptAllSuggestions()

      // Verify second edit applied
      await editorPage.verifyEditorContains(/climate risks|vulnerabilities|stakeholders/i)
      await editorPage.verifyContentIncreased(contentAfterSecondEdit!)

      // Third edit: Add answers to Section 3 - Methodological Approach
      await workspacePage.chat.sendMessage("Add answers to Section 3: Methodological Approach")
      const contentAfterThirdEdit = await editorPage.getEditorContent()
      await workspacePage.chat.waitForResponseComplete()
      await workspacePage.chat.verifyDocumentEdited(uniqueDocName)
      await workspacePage.chat.applyEdits()
      await editorPage.acceptAllSuggestions()

      // Verify third edit applied
      await editorPage.verifyEditorContains(/RCP 4.5|RCP 8.5|CMIP6|vulnerability assessment/i)
      await editorPage.verifyContentIncreased(contentAfterThirdEdit!)

      // Verify all original content preserved
      await editorPage.verifyEditorContains("Climate Change Adaptation Plan")
      await editorPage.verifyEditorContains("Firm Overview and Experience")
    },
  )

  test(
    "Pause generation and send message again",
    { tag: [AI_CHAT, CRITICAL] },
    async ({ homePage, workspacePage, editorPage }) => {
      // Open new chat workspace and enable auto-apply
      await homePage.sidebar.openNewChat()
      await workspacePage.waitForWorkspaceLoad()
      await workspacePage.selectBothMode()

      const message =
        "Create a project status report with sections for progress update, budget summary, and upcoming milestones."

      // Start generating a document
      await workspacePage.chat.toggleAutoApply(true)
      await workspacePage.chat.clickGenerate()
      await workspacePage.chat.sendMessage(message)

      // Verify generation is in progress
      await workspacePage.chat.verifyDocumentCreating()
      await workspacePage.chat.verifyChatEditContentContains(/Project Status Report|Progress Update/i)

      // Stop the generation before document is created
      await workspacePage.chat.stopGeneration()
      await workspacePage.chat.waitForGenerationStopped()

      // Send the same message again
      await workspacePage.chat.sendMessage(message)

      // Wait for document creation this time
      await workspacePage.chat.waitForResponseComplete()
      await workspacePage.chat.verifyDocumentCreated()
      await editorPage.acceptAllSuggestions()

      // Verify document was created with expected content
      await editorPage.verifyEditorContains(/project status|status report/i)
      await editorPage.verifyEditorContains(/progress|budget|milestone/i)
    },
  )
})
