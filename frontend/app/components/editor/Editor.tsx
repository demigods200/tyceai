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
  const { tabs, currentTab } = useTabStore()

  let Component = (
    <div className="flex flex-col h-full relative editor">
      <TiptapEditor />
      <AIEditNavigation />
    </div>
  )

  if (!documentId && tabs.length === 0) {
    Component = <BlankTab />
  }

  if (documentId && currentTab?.documentPath && !currentTab.documentPath.endsWith(`.${TyceFile.Document}`)) {
    Component = (
      <div className="relative h-full">
        <FilePreview documentId={documentId} />
      </div>
    )
  }

  return Component
}
