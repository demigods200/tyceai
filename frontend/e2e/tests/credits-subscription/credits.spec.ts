import { test } from "../../fixtures/pages"

test.describe("Credits & Subscription", () => {
  test.beforeEach(async ({ homePage }) => {
    await homePage.navigate()
    await homePage.waitForPageLoad()
  })

  test("View current credits balance", async ({ profilePage }) => {
    // Navigate to Profile page
    await profilePage.navigate()
    // Verify credits balance is displayed
    await profilePage.verifyCreditsDisplay()
  })
})
