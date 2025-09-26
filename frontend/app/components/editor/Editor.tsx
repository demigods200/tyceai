import { useEffect } from "react"
import useDocumentMeta from "@/hooks/use-document-meta"
import useWorkspace from "@/hooks/use-workspace"
import { useTabStore } from "@/stores/workspace-store"
import { IconCircleX, IconLoader2 } from "@tabler/icons-react"
import { useSearchParams } from "react-router"

import { TyceFile } from "@/lib/fileUtils"
import AIEditNavigation from "./AIEditNavigation"
import BlankTab from "./blank-tab"
import FilePreview from "./FilePreview"
import HighlightSelections from "./HighlightSelections"
import TiptapEditor from "./TiptapEditor"

export default function Editor() {
  const [searchParams] = useSearchParams()
  const documentId = searchParams.get("documentId")
  const { tabs, currentTab } = useTabStore()
  const { openTab } = useWorkspace()
  const { isLoading, isError } = useDocumentMeta()

  useEffect(() => {
    if (documentId && tabs.length === 0) {
      openTab({ documentId: documentId })
    }
  }, [])

  if (tabs.length === 0) {
    return <BlankTab />
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center outline-0 inset-0 h-full bg-black/30 z-20">
        <div className="absolute inset-0" />
        <p className="flex gap-2 p-4 justify-center items-centers ring-0 bg-white max-w-max rounded-lg">
          {" "}
          <IconLoader2 className="animate-spin" />
          Opening Document
        </p>
      </div>
    )
  }

  if (isError) {
    return (
      <div className="flex items-center justify-center outline-0 inset-0 h-full bg-black/30 z-20 ">
        <div className="absolute inset-0" />
        <p className="flex gap-2 p-4 justify-center items-centers ring-0 bg-white max-w-max rounded-lg">
          <IconCircleX />
          Can&apos;t load document
        </p>
      </div>
    )
  }

  const shouldShowFilePreview =
    currentTab?.metadata && !currentTab?.metadata?.virtualPath?.endsWith(`.${TyceFile.Document}`)

  if (shouldShowFilePreview) {
    return (
      <div className="relative h-full">
        <FilePreview />
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full relative editor">
      <TiptapEditor />
      {/* <HighlightSelections /> */}
      <AIEditNavigation />
    </div>
  )
}
