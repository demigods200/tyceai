export type S3File = {
  name: string
  path: string // aka virtual_path
  document_id: string // UUID for files and folders
  uploadDate: string
  size: string
  isFolder: boolean
  isIngested: boolean | null
}

export type UploadProgress = {
  name: string
  progress: number
  size: number
  path: string
  abortController?: AbortController
}

// New types for the kb-document API v2
export type DocumentItemV2 = {
  id: string // UUID as string
  virtual_path: string
  file_name: string
  is_folder: boolean
  ingestion_status: "pending" | "ingesting" | "failed" | "success" | null // null for folders
  updated_at: string
  created_at: string
  last_opened_at: string | null
}

export type ListByPathItem = {
  name: string
  path: string
  document_id: string // UUID for files and folders
  uploadDate: string | null // ISO string or null for folders
  size: number
  isFolder: boolean
  isIngested: boolean | null // True/False for files, None for folders
}

export type ListByPathResponse = {
  documents: ListByPathItem[]
}

export type CreateFolderResponse = {
  folder_id: string
  virtual_path: string
}

export type UploadKnowledgeBaseResponseV2 = {
  document_id: string
  file_path: string
}
