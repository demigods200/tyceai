import { test } from "../../fixtures/pages"
import { deletePrompt, getBearerToken, interceptPromptCreation } from "../../utils/api-helpers"
import { generateUniqueSuffix } from "../../utils/unique"

const promptName = "Edited Prompt"
const promptComposeMessage = "Edited compose message"

test.describe("AI Chat - Prompts", () => {
  test.beforeEach(async ({ homePage }) => {
    await homePage.navigate()
    await homePage.waitForPageLoad()
  })

  test("View existing chat history", async ({ homePage, workspacePage }) => {
    // Hover over sidebar to access recent chats section
    await homePage.sidebar.sidebarMain.hover()

    // Verify recent chats section is visible
    await homePage.sidebar.verifyRecentChatsSectionIsVisible()

    // Choose first recent chat
    await homePage.sidebar.chooseRecentChat(0)

    // Verify chat history is visible and in chat mode
    await workspacePage.verifyWorkspaceIsVisible()
    await workspacePage.chat.verifyChatMode()
  })

  test("Create new saved prompt", async ({ workspacePage, page, request }) => {
    // Generate unique identifier for prompt name
    const uniqueSuffix = generateUniqueSuffix()
    const promptName = `Prompt_${uniqueSuffix}`
    const promptComposeMessage = "Prompt test automation"

    // Open prompts dialog
    await workspacePage.openPromptsDialog()

    // Click 'New' button in 'Prompts' dialog
    await workspacePage.promptDialog.clickNewButtonInPromptsDialog()

    // Click 'New Prompt' option
    await workspacePage.promptDialog.clickNewPromptOption()

    // Add 'Prompt_<generated unique identify>' in Prompt name
    await workspacePage.promptDialog.fillPromptName(promptName)

    // Add 'Prompt test automation' in Prompt description
    await workspacePage.promptDialog.fillPromptComposeMessage(promptComposeMessage)

    // Click 'Save' button and intercept the response to get prompt ID
    const promptId = await interceptPromptCreation(page, async () => {
      await workspacePage.promptDialog.clickSavePromptButton()
    })

    // Verify 'Prompts' dialog appear
    await workspacePage.promptDialog.verifyPromptsDialogIsVisible()

    // Verify new prompt add success
    await workspacePage.promptDialog.verifyPromptExists(promptName)

    // Delete prompt via API
    await deletePrompt(request, promptId, getBearerToken())
  })

  test("Edit existing prompt", async ({ workspacePage }) => {
    // Open prompts dialog
    await workspacePage.openPromptsDialog()

    // Select prompt option
    await workspacePage.promptDialog.selectPromptDropdown(promptName)

    // Click 'Edit' button
    await workspacePage.promptDialog.clickEditPrompt()

    // Generate new unique prompt name
    const uniqueSuffix = generateUniqueSuffix()
    const newPromptName = `${promptName}_${uniqueSuffix}`

    // Fill prompt name
    await workspacePage.promptDialog.fillPromptName(newPromptName)

    // Generate new unique prompt description
    const newPromptComposeMessage = `${promptComposeMessage}_${uniqueSuffix}`

    // Fill prompt compose message
    await workspacePage.promptDialog.fillPromptComposeMessage(newPromptComposeMessage)

    // Click 'Save' button
    await workspacePage.promptDialog.clickSavePromptButton()

    // Verify new prompt add success
    await workspacePage.promptDialog.verifyPromptExists(newPromptName)
    await workspacePage.promptDialog.verifyPromptComposeMessage(newPromptComposeMessage)
  })

  test("Search saved prompts", async ({ homePage, workspacePage }) => {
    // Open prompts dialog
    await workspacePage.openPromptsDialog()

    // Verify prompt is visible
    await workspacePage.promptDialog.verifyPromptExists(promptName)
  })

  test("Insert existing prompt", async ({ workspacePage }) => {
    // Open prompts dialog
    await workspacePage.openPromptsDialog()

    // Select prompt
    await workspacePage.promptDialog.selectPrompt(promptName)

    // Verify prompt inserted in chat
    await workspacePage.chat.verifyPromptInsertedInChat(promptComposeMessage)
  })

  test("Delete prompt", async ({ workspacePage }) => {
    // Generate unique identifier for prompt name
    const newPromptName = `Deleted Prompt_${generateUniqueSuffix()}`

    // Open prompts dialog
    await workspacePage.openPromptsDialog()

    // Create new prompt
    await workspacePage.promptDialog.createNewPrompt(newPromptName, promptComposeMessage)

    // Fill search prompt input
    await workspacePage.promptDialog.searchPromptInput.fill(newPromptName)

    // Verify prompt is visible
    await workspacePage.promptDialog.verifyPromptExists(newPromptName)

    // Select prompt option
    await workspacePage.promptDialog.selectPromptDropdown(newPromptName)

    // Click 'Delete' button
    await workspacePage.promptDialog.clickDeletePrompt()

    // Fill search prompt input again to verify prompt is not visible
    await workspacePage.promptDialog.searchPromptInput.clear()
    await workspacePage.promptDialog.searchPromptInput.fill(newPromptName)
    await workspacePage.promptDialog.verifyPromptNotExists(newPromptName)
  })
})
