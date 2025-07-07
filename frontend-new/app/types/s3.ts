export type S3File = {
  name: string
  path: string
  uploadDate: string
  size: string
  isFolder: boolean
  isIngested: boolean | null
}

export type UploadProgress = {
  name: string
  progress: number
  size: number
  path: string
  abortController?: AbortController
}

export type FileConflict = {
  file: File
  path: string[]
}
