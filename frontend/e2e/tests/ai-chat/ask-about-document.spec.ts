import { expect, test } from "../../fixtures/pages"

test.describe("AI Chat - Ask About Document", () => {
  test.beforeEach(async ({ homePage }) => {
    // Navigate to home page
    await homePage.navigate()
    await homePage.waitForPageLoad()
  })

  test("Ask question about a document", async ({ homePage }) => {
    // Select and attach document from KB
    await homePage.chat.openDocumentsDialog()
    await homePage.chat.documents.openFolder("Tyce Sample Documents")
    await homePage.chat.documents.selectDocument("Tyce - Research Paper on AI Agents.tc")
    await homePage.chat.documents.confirmSelection()

    // Ask question and verify AI responds with document info
    await homePage.chat.sendMessage("Tell me more about this document")
    await homePage.chat.waitForResponseComplete()
    await homePage.chat.verifyAssistantMessageContains(/research-style paper|AI agents/i)
  })
})
