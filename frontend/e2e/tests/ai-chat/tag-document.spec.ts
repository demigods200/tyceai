import { expect, test } from "../../fixtures/pages"

test.describe("AI Chat - Tag Document", () => {
  test.beforeEach(async ({ homePage }) => {
    await homePage.navigate()
    await homePage.waitForPageLoad()
  })

  test("Search and select documents using @tag mentions", async ({ homePage, workspacePage }) => {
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
  })

  test("Send message with only tagged document (no additional text)", async ({ homePage, workspacePage }) => {
    const templateDoc = "Axiom Builders - Template.tc"

    await homePage.sidebar.openNewChat()
    await workspacePage.waitForWorkspaceLoad()

    // Tag a document without adding any other text
    await workspacePage.chat.type("@axiom bu")
    await workspacePage.chat.selectDocumentFromMentionDropdown(templateDoc)
    await workspacePage.chat.verifyDocumentAttached(templateDoc)

    // Send without adding message text
    await workspacePage.chat.clickSend()
    await workspacePage.chat.waitForResponseComplete()

    // Should still send and get response
    await workspacePage.chat.verifyDocumentClickableInMessage(templateDoc)
    await workspacePage.chat.verifyAssistantMessageContains(/Axiom Builders/i)
  })
})
