import path from "path"
import { fileURLToPath } from "url"
import { expect, test } from "@playwright/test"

const __dirname = path.dirname(fileURLToPath(import.meta.url))

test.describe("files", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/files")
  })

  test("upload a docx file", async ({ page }) => {
    await page.getByRole("button", { name: "Upload" }).click()
    await page.getByTestId("upload-file").waitFor({ state: "attached" })
    await page.getByTestId("upload-file").setInputFiles(path.join(__dirname, "files/Meeting Notes.docx"))
    const deletePromise = page.waitForResponse((res) => res.request().method() === "POST")
    const item = page.getByRole("listitem").filter({ hasText: "Meeting Notes.tc" }).first()
    await expect(item).toBeVisible()
    await item.getByTestId("file-options").click()
    await page.getByTestId("delete-file").click()
    await page.getByTestId("confirm-delete").click()
    await deletePromise
  })

  test("upload a pdf file", async ({ page }) => {
    await page.getByRole("button", { name: "Upload" }).click()
    await page.getByTestId("upload-file").waitFor({ state: "attached" })
    await page.getByTestId("upload-file").setInputFiles(path.join(__dirname, "files/Contract.pdf"))
    const deletePromise = page.waitForResponse((res) => res.request().method() === "POST")
    const item = page.getByRole("listitem").filter({ hasText: "Contract.pdf" }).first()
    await expect(item).toBeVisible()
    await item.getByTestId("file-options").click()
    await page.getByTestId("delete-file").click()
    await page.getByTestId("confirm-delete").click()
    await deletePromise
  })

  test("upload a folder", async ({ page }) => {
    await page.getByRole("button", { name: "Upload" }).click()
    await page.getByTestId("upload-folder").waitFor({ state: "attached" })
    await page.getByTestId("upload-folder").setInputFiles(path.join(__dirname, "files/folder_to_test"))
    const item = page
      .getByRole("listitem")
      .filter({ hasText: /^folder_to_test$/ })
      .first()
    await expect(item).toBeVisible()
    await item.dblclick()
    await page.waitForURL((url) => url.pathname.includes("files/folder_to_test"))
    const itemInFolder = page.getByRole("listitem").filter({ hasText: "Contract.pdf" }).first()
    await expect(itemInFolder).toBeVisible()
    const itemInFolder2 = page.getByRole("listitem").filter({ hasText: "Meeting Notes.tc" }).first()
    await expect(itemInFolder2).toBeVisible()

    // Clean up: go back and delete the folder
    await page.getByTestId("home-button-in-breadcrumbs").click()
    await page.waitForURL((url) => url.pathname.includes("/files"))
    const folderItem = page
      .getByRole("listitem")
      .filter({ hasText: /^folder_to_test$/ })
      .first()
    await folderItem.getByTestId("file-options").click()
    await page.getByTestId("delete-file").click()
    await page.getByTestId("confirm-delete").click()
    const deletePromise = page.waitForResponse((res) => res.request().method() === "POST")
    await deletePromise
  })

  test("create a folder", async ({ page }) => {
    await page.getByTestId("new-file-button").click()
    await page.getByRole("button", { name: "New Folder" }).click()
    await page.getByRole("textbox", { name: "Name" }).fill("TestFolder")
    await page.getByRole("button", { name: "Create" }).click()
    const item = page.getByRole("listitem").filter({ hasText: "TestFolder" }).first()
    await expect(item).toBeVisible()
    await item.dblclick()
    await page.waitForURL((url) => url.pathname.includes("/files/TestFolder"))
    await page.getByTestId("home-button-in-breadcrumbs").click()
    await page.waitForURL((url) => url.pathname.includes("/files"))
    const itemInHome = page.getByRole("listitem").filter({ hasText: "TestFolder" }).first()
    await expect(itemInHome).toBeVisible()

    // Clean up: delete the folder
    await itemInHome.getByTestId("file-options").click()
    await page.getByTestId("delete-file").click()
    await page.getByTestId("confirm-delete").click()
    const deletePromise = page.waitForResponse((res) => res.request().method() === "POST")
    await deletePromise
  })

  test("new document", async ({ page }) => {
    await page.getByTestId("new-file-button").click()
    await page.getByRole("button", { name: "New Document" }).click()
    await page.waitForURL((url) => url.pathname.includes("/workspace"))
    await page.getByTestId("editor").waitFor()
    await page.waitForURL((url) => url.searchParams.has("documentId"))
    await page.goto("/files")
    const item = page.getByRole("listitem").filter({ hasText: "New Document.tc" }).first()
    await expect(item).toBeVisible()

    // Clean up: delete the document
    await item.getByTestId("file-options").click()
    await page.getByTestId("delete-file").click()
    await page.getByTestId("confirm-delete").click()
    const deletePromise = page.waitForResponse((res) => res.request().method() === "POST")
    await deletePromise
  })

  test("rename", async ({ page }) => {
    await page.getByRole("button", { name: "Upload" }).click()
    await page.getByTestId("upload-file").waitFor({ state: "attached" })
    await page.getByTestId("upload-file").setInputFiles(path.join(__dirname, "files/folder_to_test/Contract.pdf"))
    const item = page.getByRole("listitem").filter({ hasText: "Contract.pdf" }).first()
    await expect(item).toBeVisible()
    await item.getByTestId("file-options").click()
    await page.getByRole("button", { name: "Rename" }).click()

    const renameInput = page.getByRole("textbox", { name: "Name" })
    await renameInput.clear()
    await renameInput.fill("TestRenamed")
    await renameInput.press("Enter")
    // verify the rename
    const renamedFile = page.getByRole("listitem").filter({ hasText: "TestRenamed" }).first()
    await expect(renamedFile).toBeVisible() // fail if rename doesn't work
    // clean up
    await renamedFile.getByTestId("file-options").click()
    await page.getByTestId("delete-file").click()
    await page.getByTestId("confirm-delete").click()
    const deletePromise = page.waitForResponse((res) => res.request().method() === "POST")
    await deletePromise
  })

  test("move file to folder", async ({ page }) => {
    await page.getByRole("button", { name: "Upload" }).click()
    await page.getByTestId("upload-file").waitFor({ state: "attached" })
    await page.getByTestId("upload-file").setInputFiles(path.join(__dirname, "files/Contract.pdf"))
    const fileItem = page.getByRole("listitem").filter({ hasText: "Contract.pdf" }).first()
    await expect(fileItem).toBeVisible()

    await page.getByTestId("new-file-button").click()
    await page.getByRole("button", { name: "New Folder" }).click()
    await page.getByRole("textbox", { name: "Name" }).fill("MoveTestFolder")
    await page.getByRole("button", { name: "Create" }).click()
    const folderItem = page.getByRole("listitem").filter({ hasText: "MoveTestFolder" }).first()
    await expect(folderItem).toBeVisible()

    await fileItem.getByTestId("file-options").click()
    await page.getByRole("button", { name: "Move" }).click()
    await expect(page.getByRole("button", { name: "Move Here" })).toBeVisible()
    const folderInDialog = page.getByLabel("Documents").getByText("MoveTestFolder")
    await expect(folderInDialog).toBeVisible()
    await folderInDialog.click()
    await page.getByRole("button", { name: "Move Here" }).click()

    await folderItem.getByTestId("file-options").click()
    await page.getByTestId("delete-file").click()
    await page.getByTestId("confirm-delete").click()
    const deletePromise = page.waitForResponse((res) => res.request().method() === "POST")
    await deletePromise
  })

  test("copy file from file list", async ({ page }) => {
    // Upload a file to copy
    await page.getByRole("button", { name: "Upload" }).click()
    await page.getByTestId("upload-file").waitFor({ state: "attached" })
    await page.getByTestId("upload-file").setInputFiles(path.join(__dirname, "files/Contract.pdf"))
    const fileItem = page.getByRole("listitem").filter({ hasText: "Contract.pdf" }).first()
    await expect(fileItem).toBeVisible()

    // Click the file options menu and select "Make a Copy"
    await fileItem.getByTestId("file-options").click()
    await page.getByRole("button", { name: "Make a Copy" }).click()

    // Verify copy dialog opens
    await expect(page.getByRole("dialog")).toBeVisible()
    await expect(page.getByRole("heading", { name: "Make a Copy" })).toBeVisible()

    // Verify the input is pre-filled with "Copy of Contract"
    const nameInput = page.getByRole("textbox", { name: "New file name" })
    await expect(nameInput).toBeVisible()
    await expect(nameInput).toHaveValue("Copy of Contract")

    // Change the name to something custom
    await nameInput.fill("Contract Copy Test")

    // Click the Copy button
    await page.getByRole("button", { name: "Copy" }).click()

    // Wait for success toast
    await expect(page.getByText("File copied successfully")).toBeVisible()

    // Verify dialog closes
    await expect(page.getByRole("dialog")).not.toBeVisible()

    // Check that both original and copy exist
    await expect(page.getByTitle("Contract.pdf")).toBeVisible()
    await expect(page.getByTitle("Contract Copy Test.pdf")).toBeVisible()

    // Clean up: delete both files
    for (let filename of ["Contract.pdf", "Contract Copy Test.pdf"]) {
      const deletePromise = page.waitForResponse((res) => res.request().method() === "POST")
      const item = page.getByRole("listitem").filter({ hasText: filename }).first()
      await expect(item).toBeVisible()
      await item.getByTestId("file-options").click()
      await page.getByTestId("delete-file").click()
      await page.getByTestId("confirm-delete").click()
      await deletePromise
    }
  })
})
