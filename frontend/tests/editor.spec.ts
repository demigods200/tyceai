import { expect, test } from "@playwright/test"

test.describe("editor tabs", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/workspace?mode=editor")
  })

  test("basic tab operation (open, close, switch)", async ({ page }) => {
    await expect(page.getByTestId("tab")).toHaveCount(0)
    const tabs = Array.from({ length: 3 })
      .fill(null)
      .map((_, idx) => idx)

    // Open 3 Tabs
    for (const idx of tabs) {
      await page.getByTestId("new-tab").click()
      await expect(page.getByTestId("tab")).toHaveCount(idx + 1)
      await expect(page.getByTestId("tab").last()).toHaveAttribute("data-state", "active")
    }

    // Switch tabs randomly
    tabs.sort(() => (Math.random() > 0.5 ? 1 : -1))
    for (const idx of tabs) {
      await page.getByTestId("tab").nth(idx).click()
      await expect(page.getByTestId("tab").nth(idx)).toHaveAttribute("data-state", "active")
    }

    // Close tabs
    for (let idx = tabs.length; idx > 0; idx--) {
      // Always close the last available tab to avoid index shifting issues
      await page.getByTestId("close-tab").last().click()
      await expect(page.getByTestId("tab")).toHaveCount(idx - 1)
    }
  })

  test("editor tab", async ({ page }) => {
    await page.getByTestId("new-tab").click()
    await page.getByTestId("editor").click()
    await page.getByTestId("editor").pressSequentially("Hello!")
    await page.waitForURL((url) => url.searchParams.has("documentId"))
    await page.getByTestId("new-tab").click()
    await expect(page.getByTestId("tab").last()).toHaveAttribute("data-state", "active")
    await page.waitForURL((url) => !url.searchParams.has("documentId"))
    await page.getByTestId("close-tab").last().click()
    await page.getByTestId("close-tab").click()
    await expect(page.getByTestId("tab")).toHaveCount(0)
    await expect(page.getByTestId("editor")).toBeHidden()
  })

  // test("file preview tab", async ({ page }) => {
  //   await page.getByTestId("new-tab").click()
  //   await page.getByTestId("editor").fill("Hello!")
  //   await page.waitForURL(url => url.searchParams.has("documentId"))
  //   await page.getByTestId("new-tab").click()
  //   await expect(page.getByTestId("tab").last()).toHaveAttribute("data-state", "active")
  //   await page.waitForURL(url => !url.searchParams.has("documentId"))
  //   await page.getByTestId("close-tab").last().click()
  //   await page.getByTestId("close-tab").click()
  //   await expect(page.getByTestId("tab")).toHaveCount(0)
  //   await expect(page.getByTestId("editor")).toBeHidden()
  // })
})
