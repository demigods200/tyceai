"use client";

import FileManager from "@/components/shared/FileManager"
import { KNOWLEDGE_BASE_FILE_EXTENSIONS } from "@/lib/fileUtils"
import { deleteFileFromKnowledgeBase, S3Folder, uploadToKnowledgeBase } from "@/services/uploadService"

export default function KnowledgeBase() {
  return (
    <main className="h-screen bg-neutral-100">
      <div className="flex flex-col gap-8 mx-auto container justify-center h-screen">
        <h1 className="text-3xl font-bold">Knowledge base</h1>
        <FileManager
          baseFolder={S3Folder.KNOWLEDGE_BASE_UPLOADS}
          onUploadFile={uploadToKnowledgeBase}
          onDeleteFile={deleteFileFromKnowledgeBase}
          allowedExtensions={KNOWLEDGE_BASE_FILE_EXTENSIONS}
        />
      </div>
    </main>
  )
}
