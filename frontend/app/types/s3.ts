export type S3File = {
  name: string
  path: string // aka virtual_path
  documentId: string // UUID for files and folders
  uploadDate: string
  size: number | null
  isFolder: boolean
  ingestionStatus?: "pending" | "ingesting" | "failed" | "success"
  isLongDocument?: boolean
}

export type ImportFile = {
  file_id: string
  file_name: string
  file_path: string
  mime_type: string
}

export type ImportProgress = ImportFile & {
  id: number
  failed_files: Record<string, string>
  imported_files: string[]
  total_files: ImportFile[]
}

export type UploadProgress = {
  id: string
  name: string
  progress: number
  size: number
  path: string
  relativePath?: string
  error?: Error
  abortController?: AbortController
}

export type FileResponse = {
  id: string // UUID for files and folders
  name: string
  path: string
  size: number
  isFolder: boolean
  ingestionStatus?: "pending" | "ingesting" | "failed" | "success"
  createdAt: string | null // ISO string or null for folders
  updatedAt: string | null // ISO string or null for folders
  lastOpenedAt: string | null // ISO string or null for folders
  isLongDocument?: boolean
}

export type FileListResponse = {
  documents: FileResponse[]
  has_more: boolean
}

export type FileListPageData = {
  files: S3File[]
  has_more: boolean
  last_cursor?: string
}

export type CreateFolderResponse = {
  folder_id: string
  virtual_path: string
}

export type UploadKnowledgeBaseResponse = {
  document_id: string
  file_path: string
}

export type FailedPath = {
  path: string
  reason: string
}

export type CreateBulkFolderResponse = {
  paths: string[]
  failed_paths: FailedPath[]
}

export type DocumentMetadata = {
  id: string
  url: string
  virtualPath: string
  isFolder: boolean
  createdAt?: string
  updatedAt?: string
  isLongDocument?: boolean
}
