"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { deleteFileFromKnowledgeBase, uploadToKnowledgeBase } from "@/services/s3Service"

import FileManager from "@/components/shared/FileManager"
import { TyceFile } from "@/lib/fileUtils"
import TemplateConfirmation from "./template-confirmation"

export default function KnowledgeBase() {
  const router = useRouter()
  const [selectedTemplate, setSelectedTemplate] = useState()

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
            if (file.name.endsWith(TyceFile.Document)) {
              return router.push(`/editor?documentUrl=${encodeURIComponent(file.path)}&chat=false`)
            }
            if (file.name.endsWith(TyceFile.DocumentTemplate)) {
              setSelectedTemplate(file)
            }
          }}
        />
      </div>
      {selectedTemplate && <TemplateConfirmation templateFile={selectedTemplate} />}
    </main>
  )
}
