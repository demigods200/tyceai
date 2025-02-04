export const ALLOWED_FILE_EXTENSIONS = [
  "pdf",
  "doc",
  "docx",
  "xls",
  "xlsx",
  "ppt",
  "pptx",
  "txt",
  "md",
  "html",
  "csv",
  "jpg",
  "jpeg",
  "png",
  "json",
  "json",
  "xml",
  "zip",
]

export const KNOWLEDGE_BASE_FILE_EXTENSIONS = ["md", "pdf", "docx", "pptx"]

export const validateFiles = (files, allowedExtensions = ALLOWED_FILE_EXTENSIONS) => {
  const validFiles = []
  const invalidFiles = []

  Array.from(files).forEach((file) => {
    const extension = file.name.split(".").pop().toLowerCase()
    if (allowedExtensions.includes(extension)) {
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
