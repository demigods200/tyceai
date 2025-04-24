type S3File = {
  name: string
  path: string
  uploadDate: string
  size: string
  isFolder: boolean
  isIngested: boolean | null
}

type UploadProgress = {
  name: string
  progress: number
  size: number
  path: string
  abortController?: AbortController
}

type FileConflict = {
  file: File
  path: string[]
}
