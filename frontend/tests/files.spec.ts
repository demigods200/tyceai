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
    await page.getByTestId("upload-file").setInputFiles(path.join(__dirname, "files/Contract.pdf"))
    const deletePromise = page.waitForResponse((res) => res.request().method() === "POST")
    const item = page.getByRole("listitem").filter({ hasText: "Contract.pdf" })
    await expect(item).toBeVisible()
    await item.getByTestId("file-options").click()
    await page.getByTestId("delete-file").click()
    await page.getByTestId("confirm-delete").click()
    await deletePromise
  })
})
