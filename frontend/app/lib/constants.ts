import { S3Folder } from "@/services/allServices"

import { TyceFile } from "./fileUtils"

export const NEW_DOCUMENT_ID = "11111111-1111-1111-1111-111111111111"
export const DEFAULT_DOCUMENT_PATH = `${S3Folder.DOCUMENTS}/New Document.${TyceFile.Document}`
export const DEFAULT_DOCUMENT_NAME = `New Document.${TyceFile.Document}`
export const CURRENT_DOCUMENT = "<current_document>"
export const DEFAULT_MODEL = "claude-sonnet-4-5-20250929"

export const INGESTION_TIMEOUT_MINUTES = 40

export const DRIVES = {
  PERSONAL: { path: "documents", name: "Personal" },
  SHARED: { path: "shared-drives", name: "Shared Drives" },
} as const

export const getDriveName = (path: string): string => {
  if (path === DRIVES.PERSONAL.path) return DRIVES.PERSONAL.name
  if (path === DRIVES.SHARED.path) return DRIVES.SHARED.name
  return path
}

// Default RegExp for DOMPurify with tyce protocol support
// https://www.npmjs.com/package/dompurify#:~:text=//%20Default%20RegExp%3A%20/%5E(%3F%3A(%3F%3A(%3F%3Af%7Cht)tps%3F%7Cmailto%7Ctel%7Ccallto%7Csms%7Ccid%7Cxmpp)%3A%7C%5B%5Ea%2Dz%5D%7C%5Ba%2Dz%2B.%5C%2D%5D%2B(%3F%3A%5B%5Ea%2Dz%2B.%5C%2D%3A%5D%7C%24))/i%3B
export const ALLOWED_URI_REGEXP =
  /^(?:(?:(?:f|ht)tps?|mailto|tel|callto|sms|cid|xmpp|tyce):|[^a-z]|[a-z+.-]+(?:[^a-z+.\-:]|$))/i
