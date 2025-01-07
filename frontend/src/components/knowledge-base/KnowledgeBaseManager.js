"use client"

import { useFileManager } from "@/hooks/use-file-manager"
import { S3Folder } from "@/services/uploadService"

import FileUploadButton from "@/components/shared/FileUploadButton"
import FileList from "./FileList"

export default function KnowledgeBaseManager() {
  const { files, uploadProgress, isLoading, handleUploadProgress, handleUploadComplete, handleDownload, handleDelete } =
    useFileManager(S3Folder.KNOWLEDGE_BASE_UPLOADS)

  return (
    <div className="space-y-6">
      <FileUploadButton
        folderType={S3Folder.KNOWLEDGE_BASE_UPLOADS}
        onUploadProgress={handleUploadProgress}
        onUploadComplete={handleUploadComplete}
      />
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
