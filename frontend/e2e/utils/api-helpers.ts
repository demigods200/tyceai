import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import type { APIRequestContext } from "@playwright/test"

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
 * Gets document ID by filename from the documents list
 */
export async function getDocumentIdByName(
  request: APIRequestContext,
  fileName: string,
  authToken?: string,
): Promise<string | null> {
  // Removing ending with trailing splash if present
  const apiBaseURL = (process.env.API_BASE_URL || "http://localhost:8000").replace(/\/$/, "")

  const headers = authToken ? { Authorization: `Bearer ${authToken}` } : undefined

  const response = await request.get(
    `${apiBaseURL}/kb-document/list?sort_by=last_opened_at&order=desc&limit=100&include_folders=false&include_pending=true`,
    { headers },
  )

  if (!response.ok()) {
    const body = await response.text()
    console.error(`Failed to get documents: ${response.status()} ${response.statusText()} - ${body}`)
    return null
  }

  const data = await response.json()
  const document = data.documents?.find((doc: any) => doc.name === fileName)

  return document?.id || null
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
      const documentId = await getDocumentIdByName(request, docName, authToken)
      if (documentId) {
        console.log(`Deleting document ${docName} (ID: ${documentId})`)
        await deleteDocuments(request, { documentIds: [documentId] }, authToken)
        console.log(`✓ Successfully deleted: ${docName}`)
      } else {
        console.warn(`Document not found: ${docName}`)
      }
    } catch (error) {
      console.error(`Failed to clean up ${docName}:`, error)
    }
  }

  console.log("Cleanup complete")
}
