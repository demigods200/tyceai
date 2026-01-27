import { S3FolderExtensions } from "@/services/allServices"
import { PDFDocument } from "pdf-lib"

export const TyceFile = {
  Document: "tc",
  DocumentTemplate: "tct",
}

export const LONG_PDF_PAGES = 100
export const LARGE_PDF_SIZE_BYTES = 32 * 1024 * 1024

export const validateFiles = (files: File[] | FileList, folder: string) => {
  const validFiles: File[] = []
  const invalidFiles: File[] = []
  const allowedExtensions = S3FolderExtensions[folder] || []

  Array.from(files).forEach((file) => {
    const extension = file.name.split(".").pop()!.toLowerCase()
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

export function formatFileSize(bytes: number | null | undefined) {
  if (bytes == null || isNaN(bytes)) return "—"
  if (bytes === 0) return "0 Bytes"
  const k = 1024
  const sizes = ["Bytes", "KB", "MB", "GB"]
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return Math.round(bytes / Math.pow(k, i)) + " " + sizes[i]
}

export function stripTrailingSlash(path: string): string {
  return path.replace(/\/$/, "")
}

export function getParentPath(filePath: string): string[] {
  const normalizedPath = stripTrailingSlash(filePath)
  return normalizedPath.split("/").slice(0, -1)
}

export async function validatePdf(file: File) {
  if (file.size > LARGE_PDF_SIZE_BYTES) {
    return true
  }

  const pdf = await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true })
  if (pdf.getPageCount() > LONG_PDF_PAGES) {
    return true
  }

  return false
}
