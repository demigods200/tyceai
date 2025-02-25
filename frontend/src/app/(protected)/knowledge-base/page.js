"use client"

import { deleteFileFromKnowledgeBase, S3Folder, S3FolderExtensions, uploadToKnowledgeBase } from "@/services/s3Service"

import FileManager from "@/components/shared/FileManager"

export default function KnowledgeBase() {
  return (
    <main className="h-screen bg-neutral-100">
      <div className="flex flex-col gap-6 mx-auto container justify-center h-screen p-10">
        <h1 className="text-3xl font-bold">Knowledge base</h1>
        <FileManager
          baseFolder={S3Folder.KNOWLEDGE_BASE_UPLOADS}
          onUploadFile={uploadToKnowledgeBase}
          onDeleteFile={deleteFileFromKnowledgeBase}
          allowedExtensions={S3FolderExtensions[S3Folder.KNOWLEDGE_BASE_UPLOADS]}
        />
      </div>
    </main>
  )
}
