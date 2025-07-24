import { S3Folder } from "@/services/allServices"

import { TyceFile } from "./fileUtils"

export const TOOL_CHOICES = {
  NONE: "none",
  AUTO: "auto",
  EDIT: "edit",
  SEARCH: "search",
}

export const NEW_DOCUMENT_ID = "11111111-1111-1111-1111-111111111111"
export const DEFAULT_DOCUMENT_PATH = `${S3Folder.DOCUMENTS}/New Document.${TyceFile.Document}`
export const DEFAULT_DOCUMENT_NAME = `New Document.${TyceFile.Document}`
