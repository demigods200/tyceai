import { test as base } from "@playwright/test"

import { DocumentsPage } from "../pages/documents.page"
import { EditorPage } from "../pages/editor.page"
import { HomePage } from "../pages/home.page"
import { LoginPage } from "../pages/login.page"
import { ProfilePage } from "../pages/profile.page"
import { WorkspacePage } from "../pages/workspace.page"

/* Declare the types of your fixtures */
type MyFixtures = {
  editorPage: EditorPage
  workspacePage: WorkspacePage
  homePage: HomePage
  loginPage: LoginPage
  documentsPage: DocumentsPage
  profilePage: ProfilePage
}

/* Extend base test by providing page fixtures */
export const test = base.extend<MyFixtures>({
  editorPage: async ({ page }, use) => {
    await use(new EditorPage(page))
  },

  workspacePage: async ({ page }, use) => {
    await use(new WorkspacePage(page))
  },

  homePage: async ({ page }, use) => {
    await use(new HomePage(page))
  },

  loginPage: async ({ page }, use) => {
    await use(new LoginPage(page))
  },

  documentsPage: async ({ page }, use) => {
    await use(new DocumentsPage(page))
  },

  profilePage: async ({ page }, use) => {
    await use(new ProfilePage(page))
  },
})

export { expect } from "@playwright/test"
