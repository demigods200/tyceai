import { expect, test } from "../fixtures/pages"

test.describe("Workspace Mode Switching", () => {
  test.beforeEach(async ({ homePage }) => {
    await homePage.navigate()
    await homePage.sidebar.navigateToWorkspace()
  })

  test("Switch to editor-only mode", async ({ workspacePage, page }) => {
    await workspacePage.selectEditorOnlyMode()
    await expect(page).toHaveURL(/mode=editor/)
  })

  test("Switch to chat-only mode", async ({ workspacePage, page }) => {
    await workspacePage.selectChatOnlyMode()
    await expect(page).toHaveURL(/mode=chat/)
  })

  test("Switch to both mode", async ({ workspacePage, page }) => {
    await workspacePage.selectBothMode()
    await expect(page).toHaveURL(/mode=both/)
  })
})
