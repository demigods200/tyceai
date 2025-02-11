"use client"

import { useRouter } from "next/navigation"
import { S3Folder } from "@/services/uploadService"

import FileManager from "@/components/shared/FileManager"

export default function Templates() {
  const router = useRouter()

  return (
    <main className="h-screen bg-neutral-100">
      <div className="flex flex-col gap-6 mx-auto container justify-center h-screen py-10">
        <h1 className="text-3xl font-bold">Templates</h1>
        <FileManager
          baseFolder={S3Folder.TEMPLATES}
          onFileSelect={(file) => {
            router.push(`/editor?documentUrl=${encodeURIComponent(file.path)}&chat=false`)
          }}
        />
      </div>
    </main>
  )
}
