import { expect, test } from "../fixtures/pages"

test.describe("AI Chat", () => {
  test.beforeEach(async ({ homePage }) => {
    // Navigate to home page
    await homePage.navigate()
    await homePage.waitForPageLoad()
  })

  test("Workspace - Generate document with auto-apply ON", async ({ page, homePage, workspacePage, editorPage }) => {
    // Open new chat workspace via sidebar
    await homePage.sidebar.openNewChat()
    await workspacePage.waitForWorkspaceLoad()

    // Turn on auto-apply
    await workspacePage.chat.toggleAutoApply(true)

    // Generate new document via chat
    await workspacePage.chat.clickGenerate()
    const message =
      "Create a site inspection report for the West Bridge Expansion project. Include weather conditions, safety observations, completed work, and delays."
    await workspacePage.chat.sendMessage(message)

    // Wait for document creation notification
    await expect(page.getByText("Created New Document.tc")).toBeVisible({ timeout: 45000 })

    // Accept all AI-generated suggestions in editor
    await editorPage.acceptAllSuggestions()

    // Verify document content is visible in editor
    await expect(editorPage.editor.getByText("Site Inspection Report")).toBeVisible()
  })

  test("Home Page - Ask question about a document", async ({ page, homePage }) => {
    // Open documents dialog from chat
    await homePage.chat.openDocumentsDialog()

    // Navigate to folder and select document
    const folderName = "Tyce Sample Documents"
    const fileName = "Tyce - Research Paper on AI Agents.tc"
    await homePage.chat.documents.openFolder(folderName)
    await homePage.chat.documents.selectDocument(fileName)
    await homePage.chat.documents.confirmSelection()

    // Verify document is attached before sending
    await expect(page.getByRole("button", { name: /Tyce - Research Paper on AI/ })).toBeVisible()

    // Ask a question about the document with attached document
    await homePage.chat.sendMessage("Tell me more about this document")

    // Wait for AI response to complete
    await homePage.chat.waitForResponseComplete()

    const assistantMessage = page.getByTestId("assistant-message").last()

    // Assert response contains document information
    await expect(assistantMessage).toContainText(/research-style paper|AI agents/i)
  })

  test.only("Workspace - Edit existing document with auto-apply ON", async ({
    page,
    homePage,
    workspacePage,
    editorPage,
  }) => {
    // Open new chat workspace via sidebar
    await homePage.sidebar.openNewChat()
    await workspacePage.waitForWorkspaceLoad()

    // Turn on Generate and auto-apply
    await workspacePage.chat.toggleAutoApply(true)
    await workspacePage.chat.clickGenerate()

    // Add RFP document to chat
    const rfpDocument = "Data_Migration_RFP_Questionnaire.tc"
    await workspacePage.chat.addDocumentToChat(rfpDocument)
    // Open the attached RFP document
    await workspacePage.chat.openAttachedDocument(rfpDocument)
    await editorPage.waitForDocumentContent("Request for Proposal (RFP) Questionnaire")

    const mettingDocument = "Citibank meeting notes.tc"
    await workspacePage.chat.addDocumentToChat(mettingDocument)

    // Open existing prompts
    await workspacePage.chat.openPrompts()
    // Select "Generate RFP Answers draft" prompt
    await workspacePage.chat.selectPrompt("P Generate RFP Answers draft")
    await workspacePage.chat.clickSend()

    await workspacePage.chat.waitForResponseComplete()

    // Accept all AI-generated suggestions in editor
    await editorPage.acceptAllSuggestions()

    // Verify document content is visible in editor
    await expect(editorPage.editor.getByText("Site Inspection Report")).toBeVisible()
  })
})
