import { expect, test } from "../fixtures/pages"

test.describe("AI Chat", () => {
  test.only("Generate document with auto-apply ON", async ({ page, homePage, workspacePage, editorPage }) => {
    // Navigate to home page
    await homePage.navigate()
    await homePage.waitForPageLoad()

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
    await expect(page.getByText("Created New Document.tc")).toBeVisible({ timeout: 30000 })

    // Accept all AI-generated suggestions in editor
    await editorPage.acceptAllSuggestions()

    // Verify document content is visible in editor
    await expect(editorPage.editor.getByText("Site Inspection Report")).toBeVisible()
  })

  test("should have correct title", async ({ page }) => {
    await page.goto("/")
    await expect(page).toHaveTitle(/Tyce/i)
  })
})
