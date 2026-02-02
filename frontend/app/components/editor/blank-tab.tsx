import { useState } from "react"
import { useEditorStore } from "@/hooks/use-editor-store"
import useWorkspace from "@/hooks/use-workspace"
import { S3Folder, uploadDocument } from "@/services/allServices"
import { IconCircleX, IconFileDescriptionFilled, IconFolderFilled, IconLoader2 } from "@tabler/icons-react"
import { ImportIcon } from "lucide-react"

import KnowledgeBaseSelector from "@/components/file-manager/knowledge-base-selector"

export default function BlankTab() {
  const [open, setOpen] = useState(false)
  const { openTab } = useWorkspace()
  const documentStatus = useEditorStore((state) => state.documentStatus)
  const setDocumentStatus = useEditorStore((store) => store.setDocumentStatus)

  return (
    <div className="h-full flex flex-col items-center justify-center z-50 gap-6 relative">
      {documentStatus && documentStatus?.status !== "loaded" ? (
        <div
          className="flex items-center justify-center outline-0 absolute inset-0 h-full bg-black/30 z-20 animate-in fade-in fill-mode-both delay-100"
          aria-describedby="">
          <div className="absolute inset-0" />
          <p className="flex gap-2 p-4 justify-center items-centers ring-0 bg-white max-w-max rounded-lg">
            {["loading", "importing", "exporting"].includes(documentStatus?.status ?? "") && (
              <IconLoader2 className="animate-spin" />
            )}
            {documentStatus?.status === "error" && <IconCircleX />}
            {documentStatus?.message}
          </p>
        </div>
      ) : null}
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
      <button className="w-xs relative flex flex-col items-center rounded-lg border border-[#f2f2f2] p-8 shadow-sm transition-all cursor-pointer bg-gradient-to-l from-white to-[#FCFCFD] hover:shadow-md">
        <input
          type="file"
          accept=".docx"
          title=""
          className="absolute inset-0 opacity-0 file:cursor-pointer cursor-pointer"
          onChange={async (e) => {
            const blob = e.target.files?.item(0)
            if (!blob) {
              return
            }
            setDocumentStatus({ status: "importing", message: `Importing ${blob.name}` })
            const meta = await uploadDocument(blob, S3Folder.DOCUMENTS)
            openTab({ documentId: meta.id })
          }}
        />
        <ImportIcon className="size-16 mb-6 text-white drop-shadow-lg" />
        <h2 className="mb-1 text-base font-semibold text-[#08091b]">Import document</h2>
      </button>
      <KnowledgeBaseSelector
        open={open}
        onOpenChange={setOpen}
        selectionMode="files"
        onPick={(items) => {
          const documentId = items.at(0)?.documentId
          if (!documentId) {
            return
          }
          openTab({ documentId })
          setOpen(false)
        }}
      />
    </div>
  )
}
