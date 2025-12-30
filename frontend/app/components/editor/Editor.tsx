import { useEffect } from "react"
import useDocumentMeta from "@/hooks/use-document-meta"
import useWorkspace from "@/hooks/use-workspace"
import { useWorkspaceStore } from "@/stores/workspace-store"
import { IconCircleX, IconLoader2 } from "@tabler/icons-react"
import { useSearchParams } from "react-router"

import { TyceFile } from "@/lib/fileUtils"
import BlankTab from "./blank-tab"
import FilePreview from "./FilePreview"
import HighlightSelections from "./HighlightSelections"
import TiptapEditor from "./TiptapEditor"

export default function Editor() {
  const [searchParams] = useSearchParams()
  const documentId = searchParams.get("documentId")
  const chunkParam = searchParams.get("chunk")
  const chunk = chunkParam ? parseInt(chunkParam, 10) : null
  const { tabs, currentTab } = useWorkspaceStore()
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
      <div className="relative flex items-center justify-center h-full bg-black/30">
        <p className="flex gap-2 p-4 justify-center items-centers ring-0 bg-white max-w-max rounded-lg z-10">
          <IconLoader2 className="animate-spin" />
          Opening Document
        </p>
      </div>
    )
  }

  if (isError) {
    return (
      <div className="relative flex items-center justify-center h-full bg-black/30">
        <p className="flex gap-2 p-4 justify-center items-centers ring-0 bg-white max-w-max rounded-lg z-10">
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
        <FilePreview chunk={chunk} />
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full relative editor">
      <TiptapEditor />
      {/* <HighlightSelections /> */}
    </div>
  )
}
