"use client"

import { useSearchParams } from "next/navigation"

import { TyceFile } from "@/lib/fileUtils"
import AIEditNavigation from "./AIEditNavigation"
import FilePreview from "./FilePreview"
import TiptapEditor from "./TiptapEditor"

export default function Editor() {
  const searchParams = useSearchParams()
  const documentUrl = searchParams.get("documentUrl")

  const fileName = documentUrl?.split("/").pop().split(".")[0]

  let Component = (
    <div className="flex flex-col h-full relative editor">
      <TiptapEditor fileName={fileName} />
      <AIEditNavigation />
    </div>
  )

  if (documentUrl && !documentUrl.endsWith(`.${TyceFile.Document}`)) {
    Component = (
      <div className="relative h-full">
        <FilePreview url={documentUrl} />
      </div>
    )
  }

  return Component
}
