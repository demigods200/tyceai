import { useTabStore } from "@/stores/tab-store"
import { useSearchParams } from "react-router"

import { TyceFile } from "@/lib/fileUtils"
import AIEditNavigation from "./AIEditNavigation"
import BlankTab from "./blank-tab"
import FilePreview from "./FilePreview"
import TiptapEditor from "./TiptapEditor"

export default function Editor() {
  const [searchParams] = useSearchParams()
  const documentId = searchParams.get("documentId")
  const { tabs, currentTab, isLoading } = useTabStore()

  console.log("Editor.tsx", {
    documentId,
    currentTabId: currentTab?.id,
    currentTabDocumentId: currentTab?.documentId,
    currentTabPath: currentTab?.documentPath,
    isLoading,
    totalTabs: tabs.length,
  })

  if (!documentId && tabs.length === 0) {
    return <BlankTab />
  }

  // Ensure we have consistent state before rendering
  const shouldShowFilePreview =
    documentId &&
    currentTab?.documentId === documentId &&
    currentTab?.documentPath &&
    !currentTab.documentPath.endsWith(`.${TyceFile.Document}`)

  const shouldShowTiptapEditor =
    (documentId &&
      currentTab?.documentId === documentId &&
      currentTab?.documentPath &&
      currentTab.documentPath.endsWith(`.${TyceFile.Document}`)) ||
    (!documentId && currentTab && !currentTab.documentId)

  if (shouldShowFilePreview) {
    return (
      <div className="relative h-full">
        <FilePreview documentId={documentId} />
      </div>
    )
  } else if (shouldShowTiptapEditor) {
    return (
      <div className="flex flex-col h-full relative editor">
        <TiptapEditor />
        <AIEditNavigation />
      </div>
    )
  } else {
    console.log("Waiting for consistent state...", {
      documentId,
      currentTabDocumentId: currentTab?.documentId,
      currentTabPath: currentTab?.documentPath,
      isLoading,
    })
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900 mx-auto mb-2"></div>
          <p>Waiting for consistent state...</p>
        </div>
      </div>
    )
  }
}
