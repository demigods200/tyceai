export const ALLOWED_FILE_EXTENSIONS = ["doc", "docx", "txt", "md", "html"]

export const validateFiles = (files) => {
  const validFiles = []
  const invalidFiles = []

  Array.from(files).forEach((file) => {
    const extension = file.name.split(".").pop().toLowerCase()
    if (ALLOWED_FILE_EXTENSIONS.includes(extension)) {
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
