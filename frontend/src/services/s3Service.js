import { createClientComponentClient } from "@supabase/auth-helpers-nextjs"

import { apiClient } from "@/lib/http"
import { TyceFile } from "@/lib/fileUtils"

export const S3Folder = {
  CHAT_UPLOADS_ORIGINAL: "chat-uploads-original",
  CHAT_UPLOADS_MARKDOWN: "chat-uploads-markdown",
  DOCUMENTS: "documents",
  KNOWLEDGE_BASE_UPLOADS: "knowledge-base-uploads",
  TEMPLATES: "templates",
}

// allowed extensions for <input> upload
export const S3FolderExtensions = {
  [S3Folder.CHAT_UPLOADS_ORIGINAL]: ["doc", "docx", "txt", "md", "pdf"],
  [S3Folder.CHAT_UPLOADS_MARKDOWN]: ["md"],
  [S3Folder.DOCUMENTS]: ["md", "pdf", "docx", "json", TyceFile.Document, TyceFile.DocumentTemplate],
  [S3Folder.KNOWLEDGE_BASE_UPLOADS]: ["md", "pdf", "docx", "json", TyceFile.Document, TyceFile.DocumentTemplate],
  [S3Folder.TEMPLATES]: ["docx", TyceFile.Document, TyceFile.DocumentTemplate],
}

// Helper function to get allowed extensions for a folder
export const getAllowedExtensions = (folder) => {
  return S3FolderExtensions[folder] || []
}

// Low-level S3 operations
export async function getPresignedUrls(file, path) {
  const response = await apiClient.post("s3/get-upload-url", {
    file_path: [path, file.name].join("/"),
    content_type: file.type,
  })

  if (response.status !== 200) {
    console.error("Failed to get presigned URLs: ", response)
    throw new Error("Failed to get presigned URLs")
  }

  return response.data
}

export async function uploadToPresignedUrl(presignedUrl, file, onProgress) {
  return new Promise((resolve, reject) => {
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

export async function uploadFileToS3(file, path, onProgress = null) {
  try {
    const { presigned_url, file_path } = await getPresignedUrls(file, path)
    await uploadToPresignedUrl(presigned_url, file, (progress) => onProgress?.(file.name, progress))
    return file_path
  } catch (error) {
    console.error("Upload error:", error)
    throw error // Re-throw to let the component handle the error
  }
}

export async function deleteFileFromS3(file) {
  return apiClient.delete("s3/delete", { params: { key: file.path, is_folder: file.isFolder } })
}

export async function uploadToKnowledgeBase(file, path, onProgress = null) {
  const supabase = createClientComponentClient()
  const session = await supabase.auth.getSession()
  if (!session.data.session) {
    throw new Error("User not logged in")
  }
  const formData = new FormData()
  formData.append("file", file)
  formData.append("path", path)

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()

    xhr.addEventListener("load", () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(file.name, 100)
        resolve(JSON.parse(xhr.response))
      } else {
        const errorMessage = (() => {
          try {
            return JSON.parse(xhr.response).detail || "Upload failed"
          } catch {
            return "Upload failed"
          }
        })()
        reject(new Error(errorMessage))
      }
    })

    xhr.addEventListener("error", () => reject(new Error("Network error occurred")))
    xhr.addEventListener("abort", () => reject(new Error("Upload was aborted")))

    xhr.open("POST", `${process.env.NEXT_PUBLIC_API_URL}/knowledge-base-document/`)
    xhr.setRequestHeader("Authorization", `Bearer ${session.data.session.access_token}`)
    xhr.send(formData)
  })
}

export async function deleteFileFromKnowledgeBase(file) { return apiClient.delete(`knowledge-base-document/${encodeURIComponent(file.path)}`)
}

export async function uploadChatAttachment(file, onProgress = null) {
  const supabase = createClientComponentClient()
  const session = await supabase.auth.getSession()
  if (!session.data.session) {
    throw new Error("User not logged in")
  }
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    const formData = new FormData()
    formData.append("file", file)

    xhr.addEventListener("load", () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        // Set progress to 100% when complete, we don't have a way to track progress yet
        onProgress?.(file.name, 100)
        resolve(JSON.parse(xhr.response))
      } else {
        const errorMessage = (() => {
          try {
            return JSON.parse(xhr.response).detail || "Upload failed"
          } catch {
            return "Upload failed"
          }
        })()
        reject(new Error(errorMessage))
      }
    })

    xhr.addEventListener("error", () => reject(new Error("Upload failed")))
    xhr.open("POST", `${process.env.NEXT_PUBLIC_API_URL}/chat/upload-attachment`)
    xhr.setRequestHeader("Authorization", `Bearer ${session.data.session.access_token}`)
    xhr.send(formData)
  })
}

export async function getDownloadUrl(key, view = false) {
  const response = await apiClient.get("/s3/get-download-url", {
    params: {
      key,
      view,
    },
  })

  if (response.status !== 200) {
    throw new Error("Failed to get download URL")
  }

  return response.data
}
