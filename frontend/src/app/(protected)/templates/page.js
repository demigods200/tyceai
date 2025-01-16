"use client"

import { useRouter } from "next/navigation"
import { useFileManager } from "@/hooks/use-file-manager"
import { S3Folder } from "@/services/uploadService"

import FileList from "@/components/knowledge-base/FileList"
import Sidebar from "@/components/layout/Sidebar"
import FileUploadButton from "@/components/shared/FileUploadButton"

export default function Templates() {
  const router = useRouter()
  const { files, uploadProgress, isLoading, handleUploadProgress, handleUploadComplete, handleDownload, handleDelete } =
    useFileManager(S3Folder.TEMPLATES)

  const handleFileSelect = (file) => {
    router.push(`/editor?documentUrl=${encodeURIComponent(file.path)}&chat=false`)
  }

  return (
    <div className="flex h-screen">
      <Sidebar />
      <main className="flex-1 p-8 ml-16">
        <div className="max-w-4xl mx-auto space-y-6">
          <FileUploadButton
            folderType={S3Folder.TEMPLATES}
            onUploadProgress={handleUploadProgress}
            onUploadComplete={handleUploadComplete}
          />
          <FileList
            files={files}
            uploadProgress={uploadProgress}
            onDownload={handleDownload}
            onDelete={handleDelete}
            isLoading={isLoading}
            onFileSelect={handleFileSelect}
          />
        </div>
      </main>
    </div>
  )
}
