"use client"

import { useSearchParams } from "next/navigation"
import { useTabStore } from "@/stores/tab-store"

import { TyceFile } from "@/lib/fileUtils"
import AIEditNavigation from "./AIEditNavigation"
import FilePreview from "./FilePreview"
import TiptapEditor from "./TiptapEditor"
import NewTab from "./new-tab"

export default function Editor() {
  const searchParams = useSearchParams()
  const documentUrl = searchParams.get("documentUrl")
  const { tabs } = useTabStore()

  let Component = (
    <div className="flex flex-col h-full relative editor">
      <TiptapEditor />
      <AIEditNavigation />
    </div>
  )

  if (tabs.length === 0) {
    Component = <NewTab />
  }

  if (documentUrl && !documentUrl.endsWith(`.${TyceFile.Document}`)) {
    Component = (
      <div className="relative h-full">
        <FilePreview url={documentUrl} />
      </div>
    )
  }

  return Component
}
