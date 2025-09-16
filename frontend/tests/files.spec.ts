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
})
