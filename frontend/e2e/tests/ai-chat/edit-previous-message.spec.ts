import { test } from "../../fixtures/pages"
import { AI_CHAT, HIGH } from "../../utils/test-groups"

test.describe("AI Chat - Edit Previous Message", { tag: [AI_CHAT] }, () => {
  test.beforeEach(async ({ homePage }) => {
    await homePage.navigate()
    await homePage.waitForPageLoad()
  })

  test("Edit previous user message and get new response", { tag: [AI_CHAT, HIGH] }, async ({ workspacePage }) => {
    // Send initial message about construction phases
    await workspacePage.chat.sendMessage("What are the main phases of a commercial construction project?")
    await workspacePage.chat.waitForResponseComplete()

    // Verify initial response about project phases
    await workspacePage.chat.verifyAssistantMessageContains(/phase|planning|design|construction|pre-construction/i)

    // Click edit button on the user message
    await workspacePage.chat.editLastMessage()

    // Clear and send new edited message about safety
    await workspacePage.chat.inputArea.clear()
    await workspacePage.chat.sendMessage("What safety equipment is required on a construction site?")

    // Wait for new response
    await workspacePage.chat.waitForResponseComplete()

    // Verify new response is about safety equipment, not project phases
    await workspacePage.chat.verifyAssistantMessageContains(/safety|helmet|hard hat|PPE|protective|gloves|boots/i)
  })

  test("Edit message with document attachment", { tag: [AI_CHAT, HIGH] }, async ({ workspacePage }) => {
    // Add document and send message
    const documentName = "Axiom Builders - Automation.tc"
    await workspacePage.chat.addDocumentToChat(documentName)
    await workspacePage.chat.sendMessage("Summarize this document")
    await workspacePage.chat.waitForResponseComplete()

    // Verify initial response
    await workspacePage.chat.verifyAssistantMessageContains(/Axiom/i)

    // Edit the message
    await workspacePage.chat.editLastMessage()

    // Verify document is still attached in edit mode
    await workspacePage.chat.verifyDocumentAttached(documentName)

    // Clear and send new message with same document
    await workspacePage.chat.inputArea.clear()
    await workspacePage.chat.sendMessage("What type of document is this?")
    await workspacePage.chat.waitForResponseComplete()

    // Verify new response
    await workspacePage.chat.verifyAssistantMessageContains(/template|proposal|document/i)
  })
})
