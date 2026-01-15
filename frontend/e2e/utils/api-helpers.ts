import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import type { APIRequestContext, Page } from "@playwright/test"

import type { DeleteDocumentsOptions } from "../types/api"

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

/**
 * Reads the bearer token from the Playwright auth storage state
 */
export function getBearerToken(): string {
  const storagePath = path.join(__dirname, "../playwright/.auth/user.json")
  const storageState = JSON.parse(fs.readFileSync(storagePath, "utf-8"))
  const authCookie = storageState.cookies.find((c: any) => c.name.includes("auth-token"))
  const authData = JSON.parse(Buffer.from(authCookie.value.replace("base64-", ""), "base64").toString())
  return authData.access_token
}

/**
 * Deletes documents via the KB bulk delete API
 */
export async function deleteDocuments(
  request: APIRequestContext,
  options: DeleteDocumentsOptions,
  authToken?: string,
): Promise<void> {
  const { documentIds } = options
  // Removing ending with trailing splash if present
  const apiBaseURL = (process.env.API_BASE_URL || "http://localhost:8000").replace(/\/$/, "")

  const headers = authToken ? { Authorization: `Bearer ${authToken}` } : undefined

  const response = await request.post(`${apiBaseURL}/kb-document/bulk`, {
    data: {
      operation: "delete",
      document_ids: documentIds,
    },
    headers,
  })

  if (!response.ok()) {
    const body = await response.text()
    throw new Error(`Failed to delete documents: ${response.status()} ${response.statusText()} - ${body}`)
  }
}

/**
 * Gets document IDs by filename from the documents list
 * Returns all documents matching the given name (useful when multiple documents have the same name)
 */
export async function getDocumentIdsByName(
  request: APIRequestContext,
  fileName: string,
  authToken?: string,
): Promise<string[]> {
  // Removing ending with trailing splash if present
  const apiBaseURL = (process.env.API_BASE_URL || "http://localhost:8000").replace(/\/$/, "")

  const headers = authToken ? { Authorization: `Bearer ${authToken}` } : undefined

  const response = await request.get(
    `${apiBaseURL}/kb-document/list?order=desc&limit=1000&include_folders=true&include_pending=true`,
    { headers },
  )

  if (!response.ok()) {
    const body = await response.text()
    console.error(`Failed to get documents: ${response.status()} ${response.statusText()} - ${body}`)
    return []
  }

  const data = await response.json()
  const documents = data.documents?.filter((doc: any) => doc.name === fileName) || []

  return documents.map((doc: any) => doc.id)
}

/**
 * Helper to clean up uploaded test documents
 * @param request - The APIRequestContext
 * @param documentNames - Array of document names to clean up
 * @param authToken - Optional bearer token for authentication
 */
export async function cleanupDocuments(
  request: APIRequestContext,
  documentNames: string[],
  authToken?: string,
): Promise<void> {
  if (documentNames.length === 0) {
    console.log("No documents to clean up")
    return
  }

  console.log(`Starting cleanup for ${documentNames.length} documents:`, documentNames)
  const headers = authToken ? { Authorization: `Bearer ${authToken}` } : undefined

  for (const docName of documentNames) {
    try {
      console.log(`Looking up document: ${docName}`)
      const documentIds = await getDocumentIdsByName(request, docName, authToken)
      if (documentIds.length > 0) {
        console.log(`Found ${documentIds.length} document(s) with name ${docName}`)
        console.log(`Deleting document(s) ${docName} (IDs: ${documentIds.join(", ")})`)
        await deleteDocuments(request, { documentIds }, authToken)
        console.log(`✓ Successfully deleted ${documentIds.length} document(s): ${docName}`)
      } else {
        console.warn(`Document not found: ${docName}`)
      }
    } catch (error) {
      console.error(`Failed to clean up ${docName}:`, error)
    }
  }

  console.log("Cleanup complete")
}

/**
 * Intercepts a POST request to /prompt and returns the created prompt ID from the response
 * @param page - The Playwright Page object
 * @param action - The action that triggers the POST request (e.g., clicking save button)
 * @returns The prompt ID from the response
 */
export async function interceptPromptCreation(page: Page, action: () => Promise<void>): Promise<string> {
  const responsePromise = page.waitForResponse(
    (response) => response.url().includes("/prompt") && response.request().method() === "POST" && response.ok(),
  )

  await action()

  const response = await responsePromise
  const data = await response.json()

  if (!data.id) {
    console.error("Prompt ID not found in response")
    throw new Error("Prompt ID not found in response")
  } else {
    console.log(`Created prompt with ID: ${data.id}`)
  }

  return data.id
}

/**
 * Deletes a prompt by ID via the API
 * @param request - The APIRequestContext
 * @param promptId - The prompt ID to delete
 * @param authToken - Optional bearer token for authentication
 */
export async function deletePrompt(request: APIRequestContext, promptId: string, authToken?: string): Promise<void> {
  const apiBaseURL = (process.env.API_BASE_URL || "http://localhost:8000").replace(/\/$/, "")
  const headers = authToken ? { Authorization: `Bearer ${authToken}` } : undefined

  const response = await request.delete(`${apiBaseURL}/prompt/${promptId}`, { headers })

  if (!response.ok()) {
    const body = await response.text()
    console.error(`Failed to delete prompt: ${response.status()} ${response.statusText()} - ${body}`)
  } else {
    console.log(`Deleted prompt with ID: ${promptId}`)
  }
}
