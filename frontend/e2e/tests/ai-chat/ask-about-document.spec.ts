import path from "node:path"
import { fileURLToPath } from "node:url"

import { test } from "../../fixtures/pages"
import { AI_CHAT, CRITICAL } from "../../utils/test-groups"

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const LARGE_PDF_WARNING_MESSAGE = "Documents above 32 MB or 100 pages cannot be attached. Upload to Documents instead."

const testScenarios = [
  {
    name: "Small tc document",
    folder: "Tyce Sample Documents",
    document: "Tyce - Research Paper on AI Agents.tc",
    expectedContent: /research-style paper|AI agents/i,
  },
  {
    name: "Large PDF document",
    folder: "Large Files",
    document: "Getting Your Drivers Licence_Long.pdf",
    expectedContent: /driver.*handbook|Ontario|MTO|Highway Traffic Act|licence/i,
  },
  {
    name: "PPTX presentation",
    folder: "Test Files",
    document: "Annual Report Template.pptx",
    expectedContent:
      /MSU Extension|county annual report|Michigan State University|4-H|impact|partnerships|success story/i,
  },
  {
    name: "Excel spreadsheet - xlsx",
    folder: "Test Files",
    document: "98 North Dr MXL Quote 2025.xlsx",
    expectedContent: /98 North Dr|MXL Engineering|quote|proposal|architectural|structural|permit/i,
  },

  //TODO: un-comment once the issue with large pdf files with images is resolved.
  // {
  //   name: "Large PDF document",
  //   folder: "Large Files",
  //   document: "Appendix 9.2 Wilkinson Shelter Schematic Design Package.pdf",
  //   expectedContent: /schematic|design|shelter/i,
  // },
]

test.describe("AI Chat - Ask About Document", () => {
  test.beforeEach(async ({ homePage }) => {
    await homePage.navigate()
    await homePage.waitForPageLoad()
  })

  for (const doc of testScenarios) {
    test(`${doc.name} - from KB`, { tag: [AI_CHAT, CRITICAL] }, async ({ homePage }) => {
      await homePage.chat.openDocumentsDialog()
      await homePage.chat.documents.openFolder(doc.folder)
      await homePage.chat.documents.selectDocument(doc.document)
      await homePage.chat.documents.confirmSelection()

      await homePage.chat.sendMessage("Tell me more about this document")
      await homePage.chat.waitForResponseComplete()
      await homePage.chat.verifyAssistantMessageContains(doc.expectedContent)
    })

    test(`${doc.name} - upload from computer`, { tag: [AI_CHAT, CRITICAL] }, async ({ homePage }) => {
      const filePath = path.join(__dirname, `../../data/test-files/ask-about-document/${doc.document}`)

      // Verify Large files should show warning message about size/page limits
      if (doc.folder === "Large Files") {
        await homePage.chat.selectFileToUpload(filePath)
        await homePage.chat.verifyAttachmentWarningMessage(LARGE_PDF_WARNING_MESSAGE)
        await homePage.chat.verifyAttachmentNotComplete(doc.document)
        return
      }

      await homePage.chat.uploadFile(filePath)

      await homePage.chat.sendMessage("Tell me more about this document")
      await homePage.chat.waitForResponseComplete()
      await homePage.chat.verifyAssistantMessageContains(doc.expectedContent)
    })
  }
})
