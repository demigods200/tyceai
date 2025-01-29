"use client"

import { useKnowledgeBaseFileManager } from "@/hooks/use-knowledge-base-file-manager"

import FileUploadButton from "@/components/shared/FileUploadButton"
import FileList from "./FileList"

export default function KnowledgeBaseManager() {
  const { files, uploadProgress, isLoading, handleFileUpload, handleDownload, handleDelete } =
    useKnowledgeBaseFileManager()

  return (
    <div className="space-y-6">
      <FileUploadButton onFileUpload={handleFileUpload} />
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
