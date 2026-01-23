import { test } from "../../fixtures/pages"
import { AI_CHAT, CRITICAL } from "../../utils/test-groups"

test.describe("AI Chat - Search", () => {
  test.beforeEach(async ({ homePage }) => {
    await homePage.navigate()
    await homePage.waitForPageLoad()
  })

  test("Search for docs - in folder", { tag: [AI_CHAT, CRITICAL] }, async ({ homePage, workspacePage, editorPage }) => {
    // Open new chat workspace
    await homePage.sidebar.openNewChat()
    await workspacePage.waitForWorkspaceLoad()

    // Click Search mode
    await workspacePage.chat.clickSearch()

    // Add folder to search context
    await workspacePage.chat.documents.selectFolder("Axiom")
    await workspacePage.chat.documents.confirmFolderSelection()

    // Verify folder is attached to search context
    await workspacePage.chat.verifySearchingInFolder("Axiom")

    // Send search query
    await workspacePage.chat.sendMessage(
      "what was the project value and square footage for Graywood Development project?",
    )

    // Wait for search results
    await workspacePage.chat.waitForResponseComplete()

    // Verify search found results (ensure no "not found" message)
    await workspacePage.chat.verifyAssistantMessageNotContains(/couldn't find|don't have/i)

    // Verify response contains actual project data
    await workspacePage.chat.verifyAssistantMessageContains(/First & Park|The Theodore/i)
    await workspacePage.chat.verifyAssistantMessageContains(/\$65|\$35|project value/i)
    await workspacePage.chat.verifyAssistantMessageContains(/171,670|120,000|GSF/i)

    // Click on reference link to open source document
    await workspacePage.chat.clickReference("1")

    // Verify source document opens in editor (could be any of the documents containing the project info)
    await editorPage.verifyCurrentTabContains(/GBS-Development-Group|Ramsay|Oxford-Wexford|Axiom/i)
  })
})
