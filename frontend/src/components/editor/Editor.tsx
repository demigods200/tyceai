"use client"

import { useSearchParams } from "next/navigation"
import { useTabStore } from "@/stores/tab-store"

import { TyceFile } from "@/lib/fileUtils"
import AIEditNavigation from "./AIEditNavigation"
import BlankTab from "./blank-tab"
import FilePreview from "./FilePreview"
import TiptapEditor from "./TiptapEditor"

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

  if (!documentUrl && tabs.length === 0) {
    Component = <BlankTab />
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
