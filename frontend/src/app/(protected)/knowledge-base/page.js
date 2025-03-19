"use client"

import { useRouter } from "next/navigation"
import { deleteFileFromKnowledgeBase, uploadToKnowledgeBase } from "@/services/s3Service"

import FileManager from "@/components/shared/FileManager"

export default function KnowledgeBase() {
  const router = useRouter()
  return (
    <main className="h-screen bg-neutral-100">
      <div className="flex flex-col gap-6 mx-auto container justify-center h-screen p-10">
        <FileManager
          onUploadFile={uploadToKnowledgeBase}
          onDeleteFile={deleteFileFromKnowledgeBase}
          preProcessFile={async (file, _path) => {
            return file
          }}
          onFileSelect={(file) => {
            if (file.name.endsWith(".tyce")) {
              router.push(`/chat-editor?documentUrl=${encodeURIComponent(file.path)}&isChatVisible=false`)
            }
          }}
        />
      </div>
    </main>
  )
}
