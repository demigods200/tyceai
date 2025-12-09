import { test } from "../../fixtures/pages"

test.describe("Tabs", () => {
  test.beforeEach(async ({ homePage }) => {
    await homePage.navigate()
    await homePage.waitForPageLoad()
  })

  test("Switch to another tab", async ({ homePage, documentsPage }) => {
    await homePage.createNewDocument()
    await documentsPage.waitForPageLoad()
    await documentsPage.renameCurrentTab("Doc1")
    await documentsPage.addNewTab()
    await documentsPage.renameCurrentTab("Doc2")
    await documentsPage.switchToTabByName("Doc1")
    await documentsPage.verifyCurrentActiveTabByName("Doc1")
  })
})
