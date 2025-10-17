import { expect, test } from "@playwright/test"

test.describe("editor tabs", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/workspace?mode=editor")

    // so that sidebar is closed
    await page.mouse.move(page.viewportSize()!.width / 2, page.viewportSize()!.height / 2)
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

  test("copy document from editor menu", async ({ page }) => {
    // Create a document first
    await page.getByTestId("new-tab").click()
    await page.getByTestId("editor").click()
    await page.getByTestId("editor").pressSequentially("Test document content for copy")
    await page.waitForURL((url) => url.searchParams.has("documentId"))

    // Click in the editor area to ensure focus
    await page.getByTestId("editor").click()

    // Open File menu and click Make A Copy
    await page.getByRole("menubar").getByText("File").click()
    await page.getByRole("menuitem", { name: "Make A Copy" }).click()

    // Verify copy dialog opens
    await expect(page.getByRole("dialog")).toBeVisible()
    await expect(page.getByRole("heading", { name: "Make a Copy" })).toBeVisible()

    // Verify the input is pre-filled with "Copy of New Document"
    const nameInput = page.getByRole("textbox", { name: "New file name" })
    await expect(nameInput).toBeVisible()
    await expect(nameInput).toHaveValue("Copy of New Document")

    // Change the name to something custom
    await nameInput.fill("My Custom Copy")

    // Click the Copy button
    await page.getByRole("button", { name: "Copy" }).click()

    // Wait for success toast
    await expect(page.getByText("File copied successfully")).toBeVisible()

    // Verify dialog closes
    await expect(page.getByRole("dialog")).not.toBeVisible()

    // Verify that the copied document exists in the file manager
    await page.getByRole("link", { name: "Documents" }).click()
    await page.waitForURL((url) => url.pathname.includes("/files"))
    // Move cursor away from sidebar to avoid sidebar expansion
    await page.mouse.move(page.viewportSize()!.width / 2, page.viewportSize()!.height / 2)

    // Check that both original and copy exist
    await expect(page.getByTitle("New Document.tc").first()).toBeVisible() // first() but there can be many...
    await expect(page.getByTitle("My Custom Copy.tc")).toBeVisible()

    // Clean up: delete the original copied file
    for (let filename of ["My Custom Copy.tc", "New Document.tc"]) {
      const deletePromise = page.waitForResponse((res) => res.request().method() === "POST")
      const item = page.getByRole("listitem").filter({ hasText: filename }).first()
      await expect(item).toBeVisible()
      await item.getByTestId("file-options").click()
      await page.getByTestId("delete-file").click()
      await page.getByTestId("confirm-delete").click()
      await deletePromise
    }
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

  test("move document from editor menu", async ({ page }) => {
    // Create a document first
    await page.getByTestId("new-tab").click()
    await page.getByTestId("editor").click()
    await page.getByTestId("editor").pressSequentially("Test document content")
    await page.waitForURL((url) => url.searchParams.has("documentId"))

    // Create a folder to move to
    await page.getByRole("link", { name: "Documents" }).click()
    await page.getByTestId("new-file-button").click()
    await page.getByRole("button", { name: "New Folder" }).click()
    await page.getByRole("textbox", { name: "Name" }).fill("EditorMoveTest")
    await page.getByRole("button", { name: "Create" }).click()

    // Go back to editor and test move via menu
    await page.locator("#workspace-sidebar-item").click()

    // Click in the editor area to ensure focus and move mouse away from sidebar
    await page.getByTestId("editor").click()

    // Open File menu and click Move
    await page.getByRole("menubar").getByText("File").click()
    await page.getByRole("menuitem", { name: "Move" }).click()

    // Verify move dialog opens
    await expect(page.getByRole("button", { name: "Move" })).toBeVisible()

    // Select the folder and move
    const folderInDialog = page.getByLabel("Documents").getByText("EditorMoveTest")
    await expect(folderInDialog).toBeVisible()
    await folderInDialog.click()
    await page.getByRole("button", { name: "Move" }).click()

    // Wait for success toast
    await expect(page.getByText("File moved successfully")).toBeVisible()

    // Verify dialog closes
    await expect(page.getByRole("button", { name: "Move" })).not.toBeVisible()

    // Verify that the document is moved to the folder
    await page.getByRole("link", { name: "Documents" }).click()
    await page.getByText("EditorMoveTest").dblclick()
    await page.waitForURL((url) => url.pathname.includes("/files/EditorMoveTest"))

    await expect(page.getByTitle("New Document.tc")).toBeVisible()

    // Clean up: go back and delete the folder
    await page.getByTestId("home-button-in-breadcrumbs").click()
    await page.waitForURL((url) => url.pathname.includes("/files"))
    const folderItem = page
      .getByRole("listitem")
      .filter({ hasText: /^EditorMoveTest$/ })
      .first()
    await folderItem.getByTestId("file-options").click()
    await page.getByTestId("delete-file").click()
    await page.getByTestId("confirm-delete").click()
    const deletePromise = page.waitForResponse((res) => res.request().method() === "POST")
    await deletePromise
  })
})
