import type {
  CreateFolderResponse,
  ListByPathResponse,
  S3File,
  UploadKnowledgeBaseResponseV2,
  UploadProgress,
} from "@/types/s3"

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

// Low-level S3 operations
export async function getPresignedUrls(file: File, path: string) {
  const response = await apiClient.post("s3/get-upload-url", {
    json: {
      file_path: [path, file.name].join("/"),
      content_type: file.type,
    },
  })

  if (response.status !== 200) {
    console.error("Failed to get presigned URLs: ", response)
    throw new Error("Failed to get presigned URLs")
  }

  return response.json<{ file_path: string; presigned_url: string }>()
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

export async function uploadFileToS3(
  file: File,
  path: string,
  onProgress: (fileName: string, args: Partial<UploadProgress>) => void,
) {
  try {
    const { presigned_url, file_path } = await getPresignedUrls(file, path)
    await uploadToPresignedUrl(presigned_url, file, (progress) => onProgress?.(file.name, { progress }))
    return file_path
  } catch (error) {
    console.error("Upload error:", error)
    throw error // Re-throw to let the component handle the error
  }
}

export async function deleteFileFromS3(file: S3File) {
  return apiClient.delete("s3/delete", { searchParams: { key: file.path, is_folder: file.isFolder } })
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
  documentId?: string, // if null then new document, else update existing document
): Promise<UploadKnowledgeBaseResponseV2> {
  const formData = new FormData()
  formData.append("file", file)
  formData.append("path", path)
  if (documentId) {
    formData.append("document_id", documentId)
  }

  const abortController = new AbortController()
  onProgress?.(file.name, { progress: 0, abortController, size: file.size, path: [path, file.name].join("/") })

  const response = await apiClient
    .post("kb-document/", {
      body: formData,
      timeout: 30000,
      signal: abortController.signal,
    })
    .json<UploadKnowledgeBaseResponseV2>()

  onProgress?.(file.name, { progress: 100, abortController, size: file.size, path: response.file_path })
  return response
}

export async function deleteDocumentById(documentId: string) {
  return apiClient.delete(`kb-document/${documentId}`)
}

export async function createKnowledgeBaseFolder(path: string): Promise<CreateFolderResponse> {
  const response = await apiClient.post("kb-document/folder", {
    json: { path },
  })

  if (response.status !== 200) {
    throw new Error("Failed to create folder")
  }

  return response.json<CreateFolderResponse>()
}

export async function getDownloadUrl(key: string, view = false) {
  console.log("getDownloadUrl: ", key, view)
  const response = await apiClient.get("s3/get-download-url", {
    searchParams: {
      key,
      view,
    },
  })

  if (response.status !== 200) {
    throw new Error("Failed to get download URL")
  }

  return response.json<{ url: string }>()
}

export async function downloadFiles(documentIds: string[]): Promise<{ blob: Blob; filename: string }> {
  console.log("downloadFiles: ", documentIds)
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

export async function convertFileToFormat(filePath: string, toFormat: "markdown" | "html"): Promise<string> {
  const { url } = await getDownloadUrl(filePath, true)

  // Fetch the file content
  const fileResponse = await fetch(url)
  const fileBlob = await fileResponse.blob()

  // Create FormData to send to conversion endpoint
  const formData = new FormData()
  const fileName = filePath.split("/").at(-1) || "file"
  formData.append("file", fileBlob, fileName)

  const response = await apiClient.post("document/convert-to-format", {
    body: formData,
    searchParams: { toFormat },
  })

  return await response.text()
}

export async function getDocumentDownloadUrl(documentId: string): Promise<{ url: string }> {
  const response = await apiClient.get(`kb-document/${documentId}/download-url`, {
    searchParams: { view: "true" },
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
