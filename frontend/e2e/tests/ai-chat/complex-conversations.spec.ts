import path from "node:path"
import { fileURLToPath } from "node:url"

import { test } from "../../fixtures/pages"
import { cleanupDocuments, getBearerToken } from "../../utils/api-helpers"
import { AI_CHAT, CRITICAL } from "../../utils/test-groups"
import { generateUniqueSuffix } from "../../utils/unique"

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

// Track uploaded and generated documents for cleanup
const uploadedDocuments: string[] = []

test.describe("AI Chat - Complex Conversations", () => {
  test.beforeEach(async ({ homePage }) => {
    await homePage.navigate()
    await homePage.waitForPageLoad()
  })

  test.afterEach(async ({ request }) => {
    // Clean up uploaded and generated documents after each test
    if (uploadedDocuments.length > 0) {
      const authToken = getBearerToken()
      await cleanupDocuments(request, uploadedDocuments, authToken)
      uploadedDocuments.length = 0
    }
  })

  test(
    "Multi-turn conversation with folder search and follow-ups",
    { tag: [AI_CHAT, CRITICAL] },
    async ({ homePage, workspacePage }) => {
      await homePage.sidebar.openNewChat()
      await workspacePage.waitForWorkspaceLoad()

      // Search in folder
      await workspacePage.chat.clickSearch()
      await workspacePage.chat.documents.selectFolder("Axiom")
      await workspacePage.chat.documents.confirmFolderSelection()
      await workspacePage.chat.verifySearchingInFolder("Axiom")

      // Turn 1: Initial question - updated to match actual folder content
      await workspacePage.chat.sendMessage("What are the main projects mentioned in this folder?")
      await workspacePage.chat.waitForResponseComplete()
      await workspacePage.chat.verifyAssistantMessageContains(/Portwood|Bob & Michael|The Post|CF Richmond/i)

      // Turn 2: Follow-up asking for details about an actual project
      await workspacePage.chat.sendMessage("Tell me about the Portwood project")
      await workspacePage.chat.waitForResponseComplete()
      await workspacePage.chat.verifyAssistantMessageContains(/328|rental|Woodlands Park/i)

      // Turn 3: Ask about different aspect
      await workspacePage.chat.sendMessage("Tell me about the square footage")
      await workspacePage.chat.waitForResponseComplete()
      await workspacePage.chat.verifyAssistantMessageContains(/673,345|301,860|GSF/i)

      // Turn 4: Request comparison
      await workspacePage.chat.sendMessage("Compare the project values")
      await workspacePage.chat.waitForResponseComplete()
      await workspacePage.chat.verifyAssistantMessageContains(/\$/i)
    },
  )

  test(
    "Document generation with iterative refinement",
    { tag: [AI_CHAT, CRITICAL] },
    async ({ homePage, workspacePage, editorPage, documentsPage }) => {
      // Upload document
      const rfpDocument = "Data_Migration_RFP_Questionnaire.docx"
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

      // Turn 1: Generate document (simple request for faster generation)
      await workspacePage.chat.clickGenerate()
      await workspacePage.chat.toggleAutoApply(true)
      await workspacePage.chat.sendMessage("Create a brief data migration checklist with 5 items")
      await workspacePage.chat.verifyDocumentCreated()
      await editorPage.acceptAllSuggestions()
      await editorPage.verifyEditorContains(/data migration|checklist/i)

      // Rename generated document for cleanup
      const uniqueSuffix = generateUniqueSuffix()
      const generatedDocName = `DataMigration_Plan_${uniqueSuffix}`
      await editorPage.renameCurrentTab(generatedDocName)
      uploadedDocuments.push(`${generatedDocName}.tc`)
      // Wait for document to be saved
      await workspacePage.page.waitForTimeout(5000)

      // Turn 2: Add reference document and refine
      await workspacePage.chat.addDocumentToChat(uniqueDocName)
      await workspacePage.chat.sendMessage("Based on the attached RFP, add a detailed risk assessment section")
      await workspacePage.chat.waitForResponseComplete()
      await editorPage.acceptAllSuggestions()
      await editorPage.verifyEditorContains(/risk/i)

      // Turn 3: Expand specific section
      await workspacePage.chat.sendMessage("Expand the timeline section with weekly milestones")
      await workspacePage.chat.waitForResponseComplete()
      await editorPage.acceptAllSuggestions()
      await editorPage.verifyEditorContains(/week|milestone/i)

      // Turn 4: Add technical details
      await workspacePage.chat.sendMessage("Add a section about data validation processes")
      await workspacePage.chat.waitForResponseComplete()
      await editorPage.acceptAllSuggestions()
      await editorPage.verifyEditorContains(/data validation|quality/i)
    },
  )

  test(
    "Conversation mixing search, generate, and document analysis",
    { tag: [AI_CHAT, CRITICAL] },
    async ({ homePage, workspacePage, editorPage }) => {
      await homePage.sidebar.openNewChat()
      await workspacePage.waitForWorkspaceLoad()

      // Turn 1: Search in folder
      await workspacePage.chat.clickSearch()
      await workspacePage.chat.documents.selectFolder("Tyce Sample Documents")
      await workspacePage.chat.documents.confirmFolderSelection()
      await workspacePage.chat.sendMessage("What topics are covered in the AI research paper?")
      await workspacePage.chat.waitForResponseComplete()
      await workspacePage.chat.verifyAssistantMessageContains(/AI|agent|research/i)

      // Turn 2: Add specific document and analyze
      await workspacePage.chat.addDocumentToChat("Tyce - Research Paper on AI Agents.tc")
      await workspacePage.chat.sendMessage("What are the main challenges discussed?")
      await workspacePage.chat.waitForResponseComplete()
      await workspacePage.chat.verifyAssistantMessageContains(/challenge/i)

      // Turn 3: Switch to generate mode
      await workspacePage.chat.clickGenerate()
      await workspacePage.chat.toggleAutoApply(true)
      await workspacePage.chat.sendMessage("Create an executive summary highlighting key AI challenges")
      await workspacePage.chat.verifyDocumentCreated()
      await editorPage.acceptAllSuggestions()
      await editorPage.verifyEditorContains(/executive summary|AI|challenge/i)

      // Rename generated document for cleanup
      const uniqueSuffix2 = generateUniqueSuffix()
      const generatedDocName2 = `AI_Executive_Summary_${uniqueSuffix2}`
      await editorPage.renameCurrentTab(generatedDocName2)
      uploadedDocuments.push(`${generatedDocName2}.tc`)

      // Wait for document to be saved
      await workspacePage.page.waitForTimeout(5000)

      // Turn 4: Refine the document
      await workspacePage.chat.sendMessage("Add a section with 3 recommendations")
      await workspacePage.chat.waitForResponseComplete()
      await editorPage.acceptAllSuggestions()
      await editorPage.verifyEditorContains(/recommendation/i)
    },
  )

  test(
    "Multiple documents with cross-referencing",
    { tag: [AI_CHAT, CRITICAL] },
    async ({ homePage, workspacePage }) => {
      await homePage.sidebar.openNewChat()
      await workspacePage.waitForWorkspaceLoad()

      // Attach multiple documents
      await workspacePage.chat.addDocumentToChat("Axiom Builders - Automation.tc")
      await workspacePage.chat.addDocumentToChat("Tyce - Research Paper on AI Agents.tc")

      // Turn 1: Ask about first document
      await workspacePage.chat.sendMessage("What type of company is Axiom Builders?")
      await workspacePage.chat.waitForResponseComplete()
      await workspacePage.chat.verifyAssistantMessageContains(/Axiom|construction/i)

      // Turn 2: Ask about second document
      await workspacePage.chat.sendMessage("What is the main focus of the AI research paper?")
      await workspacePage.chat.waitForResponseComplete()
      await workspacePage.chat.verifyAssistantMessageContains(/AI|agent|research/i)

      // Turn 3: Find connections between documents
      await workspacePage.chat.sendMessage("How could AI concepts be applied to construction?")
      await workspacePage.chat.waitForResponseComplete()
      await workspacePage.chat.verifyAssistantMessageContains(/AI|construction|automation/i)

      // Turn 4: Add third document and synthesize
      await workspacePage.chat.addDocumentToChat("Citibank meeting notes.tc")
      await workspacePage.chat.sendMessage("Looking at all documents, what opportunities do you see?")
      await workspacePage.chat.waitForResponseComplete()
      await workspacePage.chat.verifyAssistantMessageContains(/opportunity/i)
    },
  )

  test(
    "Mid-conversation file upload with context shift",
    { tag: [AI_CHAT, CRITICAL] },
    async ({ homePage, workspacePage }) => {
      await homePage.sidebar.openNewChat()
      await workspacePage.waitForWorkspaceLoad()

      // Turn 1: Start with general question
      await workspacePage.chat.sendMessage("What are best practices for data migration projects?")
      await workspacePage.chat.waitForResponseComplete()
      await workspacePage.chat.verifyAssistantMessageContains(/data migration|best practice/i)

      // Turn 2: Follow up
      await workspacePage.chat.sendMessage("What are the most common risks?")
      await workspacePage.chat.waitForResponseComplete()
      await workspacePage.chat.verifyAssistantMessageContains(/risk/i)

      // Turn 3: Upload document mid-conversation
      const rfpDocument = "Data_Migration_RFP_Questionnaire.docx"
      const testFilePath = path.join(__dirname, `../../data/test-files/${rfpDocument}`)
      await workspacePage.chat.uploadFile(testFilePath)
      await workspacePage.chat.sendMessage("How does this RFP relate to what we discussed?")
      await workspacePage.chat.waitForResponseComplete()
      await workspacePage.chat.verifyAssistantMessageContains(/RFP|migration/i)

      // Turn 4: Connect back to earlier conversation
      await workspacePage.chat.sendMessage("Do the RFP sections cover the risks we discussed?")
      await workspacePage.chat.waitForResponseComplete()
      await workspacePage.chat.verifyAssistantMessageContains(/risk|section/i)
    },
  )
})
