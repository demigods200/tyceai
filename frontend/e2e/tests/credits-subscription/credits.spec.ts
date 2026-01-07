import { test } from "../../fixtures/pages"
import { CREDITS_SUBSCRIPTION, HIGH, REGRESSION } from "../../utils/test-groups"

test.describe("Credits & Subscription", () => {
  test.beforeEach(async ({ homePage }) => {
    await homePage.navigate()
    await homePage.waitForPageLoad()
  })

  test("View current credits balance", { tag: [REGRESSION, CREDITS_SUBSCRIPTION, HIGH] }, async ({ profilePage }) => {
    // Navigate to Profile page
    await profilePage.navigate()
    // Verify credits balance is displayed
    await profilePage.verifyCreditsDisplay()
  })
})
