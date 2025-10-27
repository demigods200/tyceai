import { useState } from "react"
import useWorkspace from "@/hooks/use-workspace"
import { IconFileDescriptionFilled, IconFolderFilled } from "@tabler/icons-react"

import KnowledgeBaseSelector from "@/components/file-manager/knowledge-base-selector"

export default function BlankTab() {
  const [open, setOpen] = useState(false)
  const { openTab } = useWorkspace()

  return (
    <div className="h-full flex flex-col items-center justify-center z-50 gap-6">
      <button
        className="w-xs relative flex flex-col items-center rounded-lg border border-[#f2f2f2] p-8 shadow-sm transition-all cursor-pointer bg-gradient-to-l from-white to-[#FCFCFD] hover:shadow-md"
        onClick={() => {
          openTab()
        }}>
        <IconFileDescriptionFilled className="size-16 mb-6 text-white drop-shadow-lg" />
        <h2 className="mb-1 text-base font-semibold text-[#08091b]">New document</h2>
      </button>
      <button
        className="w-xs relative flex flex-col items-center rounded-lg border border-[#f2f2f2] p-8 shadow-sm transition-all cursor-pointer bg-gradient-to-l from-white to-[#FCFCFD] hover:shadow-md"
        onClick={() => setOpen(true)}>
        <IconFolderFilled className="size-16 mb-6 text-white drop-shadow-lg" />
        <h2 className="mb-1 text-base font-semibold text-[#08091b]">Open document</h2>
      </button>
      <KnowledgeBaseSelector
        open={open}
        onOpenChange={setOpen}
        selectionMode="files"
        onPick={async (selectedFiles) => {
          const documentId = selectedFiles?.at(0)?.documentId
          if (!documentId) {
            return
          }
          openTab({ documentId, inPlace: true })
          setOpen(false)
        }}
      />
    </div>
  )
}
