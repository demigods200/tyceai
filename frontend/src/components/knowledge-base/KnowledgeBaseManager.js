"use client"

import { useFileManager } from "@/hooks/use-file-manager"

import FileUploadButton from "@/components/shared/FileUploadButton"
import { KNOWLEDGE_BASE_FILE_EXTENSIONS } from "@/lib/fileUtils"
import FileList from "./FileList"

export default function KnowledgeBaseManager() {
  const { files, uploadProgress, isLoading, handleFileUpload, handleDownload, handleDelete } =
    useFileManager()

  return (
    <div className="space-y-6">
      <FileUploadButton onFileUpload={handleFileUpload} allowedExtensions={KNOWLEDGE_BASE_FILE_EXTENSIONS} />
      <FileList
        files={files}
        uploadProgress={uploadProgress}
        onDownload={handleDownload}
        onDelete={handleDelete}
        isLoading={isLoading}
      />
    </div>
  )
}
