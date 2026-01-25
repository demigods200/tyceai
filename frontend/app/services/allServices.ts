import type {
  CreateBulkFolderResponse,
  CreateFolderResponse,
  DocumentMetadata,
  FileListResponse,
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
  ATTACHMENTS: "attachments",
  TEMPLATES: "templates",
}

// allowed extensions for <input> upload
export const S3FolderExtensions = {
  [S3Folder.CHAT_UPLOADS_ORIGINAL]: [
    "pdf",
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

export async function uploadToPresignedUrl(
  presignedUrl: string,
  file: File,
  contentType: string,
  onProgress: (progress: number) => void,
  signal?: AbortSignal,
) {
  if (signal?.aborted) {
    return
  }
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

    signal?.addEventListener("abort", () => xhr.abort(), { once: true })
    xhr.open("PUT", presignedUrl)
    xhr.setRequestHeader("Content-Type", contentType)
    xhr.send(file)
  })
}

export async function listDocumentsByPath(path: string, includefolders = true): Promise<FileListResponse> {
  const response = await apiClient.get("kb-document/list", {
    searchParams: {
      path: path,
      include_folders: includefolders,
    },
  })

  if (response.status !== 200) {
    throw new Error("Failed to fetch files")
  }

  return response.json<FileListResponse>()
}

export async function getPresignedUploadUrl(
  path: string,
  filename: string,
  contentType: string,
  documentId?: string,
  destination: "documents" | "attachments" = "documents",
  signal?: AbortSignal,
): Promise<{
  document_id: string
  upload_url: string
  expires_in: number
}> {
  const response = await apiClient.post("kb-document/presigned-upload", {
    json: {
      path,
      filename,
      content_type: contentType,
      document_id: documentId,
      destination,
    },
    signal,
  })
  return await response.json()
}

export async function uploadDocument(
  file: File,
  path: string, // path of the folder to upload to
  onProgress?: (fileName: string, args: Partial<UploadProgress>) => void,
  documentId?: string, // if null then new document, else update existing document,
  destination: "documents" | "attachments" = "documents",
  createFolders: boolean = true,
  signal?: AbortSignal,
): Promise<DocumentMetadata> {
  const contentType = file.type || "application/octet-stream"

  onProgress?.(file.name, { progress: 0, size: file.size, path: [path, file.name].join("/") })

  try {
    onProgress?.(file.name, { progress: 10, size: file.size })
    const { document_id, upload_url } = await getPresignedUploadUrl(
      path,
      file.name,
      contentType,
      documentId,
      destination,
      signal,
    )
    onProgress?.(file.name, { progress: 20, size: file.size })
    await uploadToPresignedUrl(
      upload_url,
      file,
      contentType,
      (progress) => {
        // Map S3 upload progress (20-80%)
        const mappedProgress = 20 + progress * 0.6
        onProgress?.(file.name, { progress: mappedProgress, size: file.size })
      },
      signal,
    )

    onProgress?.(file.name, { progress: 90, size: file.size })
    const document = await apiClient
      .post<DocumentMetadata>("kb-document/create-from-s3", {
        json: {
          document_id,
          path,
          filename: file.name,
          content_type: contentType,
          create_folders: createFolders,
          destination,
        },
        signal,
      })
      .json()

    onProgress?.(file.name, { progress: 100, size: file.size, path: document.virtualPath })
    return document
  } catch (error) {
    if (error instanceof Error) {
      onProgress?.(file.name, { error, size: file.size })
    }
    throw error
  }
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
): Promise<{
  document_id: string
  new_virtual_path: string
}> {
  const response = await apiClient.post("kb-document/rename", {
    json: {
      document_id: documentId,
      new_virtual_path: newVirtualPath,
    },
  })

  if (response.status !== 200) {
    throw new Error("Failed to rename document")
  }
  return await response.json()
}

export async function retryDocumentIngestion(documentId: string): Promise<void> {
  const response = await apiClient.post(`kb-document/${documentId}/retry-ingestion`)

  if (response.status !== 202) {
    throw new Error("Failed to retry ingestion")
  }
}
// TODO: to be deprecated
export async function getOrganizationUsers(): Promise<{
  users: Array<{
    id: string
    name: string | null
    email: string
  }>
}> {
  const response = await apiClient.get("user/organization/users")

  if (response.status !== 200) {
    throw new Error("Failed to fetch organization users")
  }

  return response.json()
}
