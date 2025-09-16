import type {
  CreateBulkFolderResponse,
  CreateFolderResponse,
  DocumentMetadata,
  ListByPathResponse,
  UploadProgress,
} from "@/types/s3"
import type { Options } from "ky"

import apiClient from "@/lib/ky"

export const TyceFile = {
  Document: "tc",
  DocumentTemplate: "tct",
}

export const S3Folder = {
  CHAT_UPLOADS_ORIGINAL: "chat-uploads-original",
  CHAT_UPLOADS_MARKDOWN: "chat-uploads-markdown",
  DOCUMENTS: "documents",
  TEMPLATES: "templates",
}

// allowed extensions for <input> upload
export const S3FolderExtensions = {
  [S3Folder.CHAT_UPLOADS_ORIGINAL]: [
    "pdf",
    "doc",
    "docx",
    "xls",
    "xlsx",
    "ppt",
    "pptx",
    "txt",
    "md",
    TyceFile.Document,
    TyceFile.DocumentTemplate,
  ],
  [S3Folder.CHAT_UPLOADS_MARKDOWN]: ["md"],
  [S3Folder.DOCUMENTS]: [
    "pdf",
    "doc",
    "docx",
    "xls",
    "xlsx",
    "ppt",
    "pptx",
    "txt",
    "md",
    "csv",
    TyceFile.Document,
    TyceFile.DocumentTemplate,
  ],
  [S3Folder.TEMPLATES]: ["docx", TyceFile.Document, TyceFile.DocumentTemplate],
}

// Helper function to get allowed extensions for a folder
export const getAllowedExtensions = (folder: string) => {
  return S3FolderExtensions[folder] || []
}

export async function uploadToPresignedUrl(presignedUrl: string, file: File, onProgress: (progress: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest()

    xhr.upload.addEventListener("progress", (event) => {
      if (event.lengthComputable) {
        const percentComplete = (event.loaded / event.total) * 100
        onProgress?.(percentComplete)
      }
    })

    xhr.addEventListener("load", () => {
      if (xhr.status === 200) {
        resolve()
      } else {
        reject(new Error(`Upload failed with status ${xhr.status}`))
      }
    })

    xhr.addEventListener("error", () => {
      reject(new Error("Upload failed"))
    })

    xhr.open("PUT", presignedUrl)
    xhr.setRequestHeader("Content-Type", file.type)
    xhr.send(file)
  })
}

export async function listDocumentsByPath(path: string, includefolders = true): Promise<ListByPathResponse> {
  const response = await apiClient.get("kb-document/list-by-path", {
    searchParams: {
      path: path,
      include_folders: includefolders,
    },
  })

  if (response.status !== 200) {
    throw new Error("Failed to fetch files")
  }

  return response.json<ListByPathResponse>()
}

export async function uploadToKnowledgeBase(
  file: File,
  path: string,
  onProgress?: (fileName: string, args: Partial<UploadProgress>) => void,
  documentId?: string, // if null then new document, else update existing document,
  createFolders: boolean = true,
  abortController?: AbortController,
) {
  const formData = new FormData()
  formData.append("file", file)
  formData.append("path", path)
  formData.append("create_folders", createFolders.toString())
  if (documentId) {
    formData.append("document_id", documentId)
  }

  if (!abortController) {
    abortController = new AbortController()
  }
  onProgress?.(file.name, { progress: 0, abortController, size: file.size, path: [path, file.name].join("/") })

  const response = await apiClient
    .post("kb-document/", {
      body: formData,
      timeout: 30000,
      signal: abortController.signal,
    })
    .json<DocumentMetadata>()

  onProgress?.(file.name, { progress: 100, abortController, size: file.size, path: response.virtualPath })
  return response
}

export async function deleteDocumentById(documentId: string) {
  return apiClient.delete(`kb-document/${documentId}`)
}

export async function createKnowledgeBaseFolder(
  path: string,
  recursive: boolean = false,
): Promise<CreateFolderResponse> {
  const response = await apiClient.post("kb-document/folder", {
    json: { path, recursive },
  })

  if (response.status !== 200) {
    throw new Error("Failed to create folder")
  }

  return response.json<CreateFolderResponse>()
}

export async function createKnowledgeBaseFolderTree(paths: string[]): Promise<CreateBulkFolderResponse> {
  const response = await apiClient.post("kb-document/bulk-folders", {
    json: { paths },
  })

  if (response.status !== 200) {
    throw new Error("Failed to create folder tree")
  }
  return response.json<CreateBulkFolderResponse>()
}

export async function downloadFiles(documentIds: string[]): Promise<{ blob: Blob; filename: string }> {
  const response = await apiClient.post("kb-document/download", {
    json: { document_ids: documentIds },
  })

  const contentDisposition = response.headers.get("content-disposition")
  let filename = "download"
  if (contentDisposition) {
    const filenameMatch = contentDisposition.match(/filename=([^;]+)/)
    if (filenameMatch) {
      filename = filenameMatch[1].replace(/['"]/g, "")
    }
  }

  // Fallback for multiple files
  if (documentIds.length > 1) {
    filename = "download.zip"
  }

  const blob = await response.blob()

  return { blob, filename }
}

export async function getDocumentDownloadUrl(documentId: string, view: boolean = true): Promise<{ url: string }> {
  const response = await apiClient.get(`kb-document/${documentId}/download-url`, {
    searchParams: { view: view.toString() },
  })
  return await response.json()
}

export async function getDocumentMetadata(documentId: string): Promise<{
  id: string
  virtual_path: string
  is_folder: boolean
  created_at: string | null
  updated_at: string | null
}> {
  const response = await apiClient.get(`kb-document/${documentId}/metadata`)
  return await response.json()
}

export function getDocument(documentId: string, options?: Options) {
  return apiClient.get(`kb-document/${documentId}`, options).json<DocumentMetadata>()
}

export async function renameDocument(
  documentId: string,
  newVirtualPath: string,
  abortController?: AbortController,
): Promise<{
  document_id: string
  new_virtual_path: string
}> {
  const response = await apiClient.post("kb-document/rename", {
    json: {
      document_id: documentId,
      new_virtual_path: newVirtualPath,
    },
    signal: abortController?.signal,
  })

  if (response.status !== 200) {
    throw new Error("Failed to rename document")
  }

  return await response.json()
}
