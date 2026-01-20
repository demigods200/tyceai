import { expect, test } from "../../fixtures/pages"
import { AI_CHAT, CRITICAL } from "../../utils/test-groups"

test.describe("AI Chat - Mention Document", () => {
  test.beforeEach(async ({ homePage }) => {
    await homePage.navigate()
    await homePage.waitForPageLoad()
  })

  test(
    "@ file-list suggestions - Search and select documents using @mentions",
    { tag: [AI_CHAT, CRITICAL] },
    async ({ homePage, workspacePage }) => {
      // Define exact document names
      const templateDoc = "Axiom Builders - Template.tc"
      const proposalDoc = "M_akola_EOI-Pre-Qualification-CM-GC_AxiomBuilders-Proposal.pdf"

      // Open new chat workspace
      await homePage.sidebar.openNewChat()
      await workspacePage.waitForWorkspaceLoad()

      // Search for first document using partial @mention
      await workspacePage.chat.type("@axiom bu")

      // Select the Axiom Builders document from dropdown by exact name
      await workspacePage.chat.selectDocumentFromMentionDropdown(templateDoc)

      // Verify first document is attached
      await workspacePage.chat.verifyDocumentAttached(templateDoc)

      // Continue typing to search for second document
      await workspacePage.chat.type(" @akola")

      // Select the Akola document from dropdown by exact name
      await workspacePage.chat.selectDocumentFromMentionDropdown(proposalDoc)

      // Verify both documents are attached
      await workspacePage.chat.verifyDocumentAttached(templateDoc)
      await workspacePage.chat.verifyDocumentAttached(proposalDoc)
      // Add final message text
      await workspacePage.chat.type(" tell me more about these documents")

      // Send the message
      await workspacePage.chat.clickSend()

      // Wait for AI response
      await workspacePage.chat.waitForResponseComplete()

      // Verify both documents appear as clickable buttons in the sent message
      await workspacePage.chat.verifyDocumentClickableInMessage(templateDoc)
      await workspacePage.chat.verifyDocumentClickableInMessage(proposalDoc)

      // Verify assistant responds about both documents
      await workspacePage.chat.verifyAssistantMessageContains(/Axiom Builders/i)
      await workspacePage.chat.verifyAssistantMessageContains(/akola/i)

      // Verify the response discusses both documents meaningfully
      await workspacePage.chat.verifyAssistantMessageContains(/template/i)
      await workspacePage.chat.verifyAssistantMessageContains(/EOI|Expression of Interest|Pre-Qualification/i)
    },
  )

  test(
    "@ file-list suggestions - Send message with only mentioned document (no additional text)",
    { tag: [AI_CHAT, CRITICAL] },
    async ({ homePage, workspacePage }) => {
      const templateDoc = "Axiom Builders - Template.tc"

      await homePage.sidebar.openNewChat()
      await workspacePage.waitForWorkspaceLoad()

      // Mention a document without adding any other text
      await workspacePage.chat.type("@axiom bu")
      await workspacePage.chat.selectDocumentFromMentionDropdown(templateDoc)
      await workspacePage.chat.verifyDocumentAttached(templateDoc)

      // Send without adding message text
      await workspacePage.chat.clickSend()
      await workspacePage.chat.waitForResponseComplete()

      // Should still send and get response
      await workspacePage.chat.verifyDocumentClickableInMessage(templateDoc)
      await workspacePage.chat.verifyAssistantMessageContains(/Axiom Builders/i)
    },
  )

  test(
    "@ file-list suggestions - Navigate and select documents using keyboard",
    { tag: [AI_CHAT, CRITICAL] },
    async ({ homePage, workspacePage }) => {
      // Define Tag document names (already in KB)
      const tag1Doc = "Tag 1.tc"
      const tag2Doc = "Tag 2.tc"
      const tag3Doc = "Tag 3.tc"

      await homePage.sidebar.openNewChat()
      await workspacePage.waitForWorkspaceLoad()

      // Type @tag to trigger dropdown with Tag documents
      await workspacePage.chat.type("@tag")

      // First item is selected by default, just press Enter
      await workspacePage.page.keyboard.press("Enter")

      // Get all attached documents and verify one Tag document is attached
      await workspacePage.chat.verifyAttachedDocumentCount(1)

      // Add second document - press ArrowDown once to get to second item
      await workspacePage.chat.type(" @tag")
      await workspacePage.page.keyboard.press("ArrowDown") // Moves to second item
      await workspacePage.page.keyboard.press("Enter")

      // Verify two documents are attached
      await workspacePage.chat.verifyAttachedDocumentCount(2)

      // Add third document - press ArrowDown twice to get to third item
      await workspacePage.chat.type(" @tag")
      await workspacePage.page.keyboard.press("ArrowDown") // Moves to second item
      await workspacePage.page.keyboard.press("ArrowDown") // Moves to third item
      await workspacePage.page.keyboard.press("Enter")

      // Verify all three Tag documents are attached
      await workspacePage.chat.verifyAttachedDocumentCount(3)
      const attachedDocs = await workspacePage.chat.getAttachedDocuments()

      // Verify specifically that Tag 1, Tag 2, and Tag 3 are all present
      expect(attachedDocs).toContain(tag1Doc)
      expect(attachedDocs).toContain(tag2Doc)
      expect(attachedDocs).toContain(tag3Doc)

      // Send message and verify all three documents appear
      await workspacePage.chat.type(" compare these")
      await workspacePage.chat.clickSend()
      await workspacePage.chat.waitForResponseComplete()

      // Verify all three Tag documents appear in the sent message
      await workspacePage.chat.verifyDocumentClickableInMessage(tag1Doc)
      await workspacePage.chat.verifyDocumentClickableInMessage(tag2Doc)
      await workspacePage.chat.verifyDocumentClickableInMessage(tag3Doc)
    },
  )
})
