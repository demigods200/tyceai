import { S3FolderExtensions } from "@/services/s3Service"

export const TyceFile = {
  Document: "tdc",
  DocumentTemplate: "tdt",
}

export const validateFiles = (files, folder) => {
  const validFiles = []
  const invalidFiles = []
  const allowedExtensions = S3FolderExtensions[folder] || []

  Array.from(files).forEach((file) => {
    const extension = file.name.split(".").pop().toLowerCase()
    if (!allowedExtensions.length || allowedExtensions.includes(extension)) {
      validFiles.push(file)
    } else {
      invalidFiles.push(file)
    }
  })

  return {
    validFiles,
    invalidFiles,
    hasInvalidFiles: invalidFiles.length > 0,
    allFilesValid: invalidFiles.length === 0,
  }
}

export function formatFileSize(bytes) {
  if (bytes === 0) return "0 Bytes"
  const k = 1024
  const sizes = ["Bytes", "KB", "MB", "GB"]
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i]
}
