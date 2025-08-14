import { useMemo, useState } from "react"
import useDocxFile from "@/hooks/use-docx-file"
import useDownloadFile from "@/hooks/use-download-file"
import usePendingAttachmentsStore from "@/hooks/use-pending-attachments-store"
import useTabs from "@/hooks/use-tabs"
import { IconDownload, IconFile, IconFiles, IconLoader2, IconPlus } from "@tabler/icons-react"

import FileTypeIcon from "../icons/file-type-icon"
import { Button } from "../ui/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "../ui/dialog"

type KnowledgeBaseDocument = {
  file_path: string
  id: string
  score: number
  file_name: string
  // content: string  // content is not provided to reduce context length of conversation!
}

export default function SourcePreview({ children }: { children: React.ReactNode }) {
  const { download, isDownloading, variables } = useDownloadFile()
  const [open, setOpen] = useState(false)
  const { openById } = useTabs()
  const { openDocxFile, isOpening, docxDocumentId } = useDocxFile({
    callback(documentId) {
      openById(documentId)
      setOpen(false)
    },
  })

  const addPendingSource = usePendingAttachmentsStore((state) => state.addPendingSource)

  const sources = useMemo(() => {
    if (typeof children !== "string") {
      console.error("SourcePreview: Expected children to be a JSON string, received:", typeof children)
      return []
    }
    try {
      const parsed = JSON.parse(children)

      if (parsed && typeof parsed === "object" && Array.isArray(parsed.documents)) {
        return parsed.documents as KnowledgeBaseDocument[]
      }

      return []
    } catch (error) {
      console.error("SourcePreview: Failed to parse children JSON string:", error)
      return []
    }
  }, [children])

  const handleAddSource = (document: KnowledgeBaseDocument) => {
    if (document.file_name && document.id) {
      addPendingSource({ name: document.file_name, id: document.id })
    } else {
      console.error("SourcePreview: Could not add source with invalid file_name or id:", document)
    }
  }

  const handleOpen = (document: KnowledgeBaseDocument) => {
    if (document.file_name.endsWith(".docx")) {
      openDocxFile({ documentId: document.id, filePath: document.file_path })
    } else {
      openById(document.id)
    }
  }

  const handleDownload = (document: KnowledgeBaseDocument) => {
    download([document.id])
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger className="cursor-pointer" asChild>
        <Button variant="link" className="px-4 mt-2 h-max [&_svg]:size-5 font-semibold text-gray-500">
          {/* <div className="*:data-[slot=avatar]:ring-background flex -space-x-2 *:data-[slot=avatar]:ring-2 *:data-[slot=avatar]:grayscale">
            {sources.map((document) => (
              <div className="p-1 rounded-full border">
                <FileTypeIcon name={document.file_name} />
              </div>
            ))}
          </div> */}
          <IconFiles />
          Sources
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl gap-0" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>Sources</DialogTitle>
        </DialogHeader>
        <div className="space-y-2 max-h-[60vh] overflow-y-auto pr-2 bg-gray-100 py-4 rounded-xl">
          {sources.length > 0 ? (
            sources.map((document, index) => (
              <div
                key={document.id || index}
                className="flex items-center justify-between gap-3 rounded-md bg-white border border-gray-200 px-3 py-5 hover:bg-gray-50 m-2">
                <div className="flex items-center gap-3 overflow-hidden">
                  <FileTypeIcon name={document.file_name} className="h-5 w-5 text-gray-500 flex-shrink-0" />
                  <span className="text-sm text-gray-700 truncate" title={document.file_name}>
                    {document.file_name}
                  </span>
                </div>
                <div className="flex items-center gap-1 flex-shrink-0">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 gap-1 hover:bg-gray-300"
                    aria-label={`Add source ${document.file_name}`}
                    onClick={() => handleAddSource(document)}>
                    <IconPlus className="h-4 w-4" />
                    <span>Add</span>
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 gap-1 hover:bg-gray-300"
                    onClick={() => handleOpen(document)}
                    aria-label={`Open ${document.file_name}`}>
                    {isOpening && docxDocumentId === document.id ? (
                      <IconLoader2 className="animate-spin size-4" />
                    ) : (
                      <IconFile className="size-4" />
                    )}
                    <span>Open</span>
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 gap-1 hover:bg-gray-300"
                    onClick={() => handleDownload(document)}
                    disabled={isDownloading && variables?.includes(document.id)}
                    aria-label={`Download source ${document.file_name}`}>
                    {isDownloading && variables?.includes(document.id) ? (
                      <IconLoader2 className="animate-spin size-4" />
                    ) : (
                      <IconDownload className="size-4" />
                    )}
                    <span>Download</span>
                  </Button>
                </div>
              </div>
            ))
          ) : (
            <p className="text-sm text-gray-500 px-2">No sources available or data is invalid.</p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
