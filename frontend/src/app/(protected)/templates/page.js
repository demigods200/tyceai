"use client"

import { useRouter } from "next/navigation"
import { S3Folder } from "@/services/s3Service"

import FileManager from "@/components/shared/FileManager"

export default function Templates() {
  const router = useRouter()

  return (
    <main className="h-screen bg-neutral-100">
      <div className="flex flex-col gap-6 mx-auto container justify-center h-screen p-10">
        <h1 className="text-3xl font-bold">Templates</h1>
        <FileManager
          baseFolder={S3Folder.TEMPLATES}
          preProcessFile={async (file) => {
            if (!file.name.endsWith(".docx")) {
              return file
            }
            const formData = new FormData()
            formData.set("file", file)
            const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/document/import`, {
              method: "POST",
              body: formData,
            })
            const data = await response.json()
            const newFile = new File([JSON.stringify(data.document, null, 2)], file.name.replace(".docx", ".tyce"), {
              type: "application/json",
            })
            Object.defineProperties(newFile, {
              path: { value: file.path, writable: true, enumerable: true },
              webkitRelativePath: { value: file.webkitRelativePath, writable: true, enumerable: true },
            })
            return newFile
          }}
          onFileSelect={(file) => {
            router.push(`/chat-editor?documentUrl=${encodeURIComponent(file.path)}&isChatVisible=false`)
          }}
        />
      </div>
    </main>
  )
}
