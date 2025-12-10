import { test } from "../../fixtures/pages"

test.describe("Tabs", () => {
  test.beforeEach(async ({ homePage }) => {
    await homePage.navigate()
    await homePage.waitForPageLoad()
  })

  test("Switch to another tab", async ({ homePage, editorPage }) => {
    await homePage.createNewDocument()
    await editorPage.waitForPageLoad()
    await editorPage.renameCurrentTab("Doc1")
    await editorPage.addNewTab()
    await editorPage.renameCurrentTab("Doc2")
    await editorPage.switchToTabByName("Doc1")
    await editorPage.verifyCurrentActiveTabByName("Doc1")
  })
})
