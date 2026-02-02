import { useMemo, useState } from "react"
import useDocxFile from "@/hooks/use-docx-file"
import useDownloadFile from "@/hooks/use-download-file"
import useWorkspace from "@/hooks/use-workspace"
import { useComposeStore } from "@/stores/compose-store"
import { IconDownload, IconFile, IconFiles, IconLoader2, IconPlus } from "@tabler/icons-react"

import FileTypeIcon from "../icons/file-type-icon"
import { Button } from "../ui/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "../ui/dialog"

type SearchedDocument = {
  document_index: number
  name: string
  document_id: string
  path: string
  summary: string
  chunks: string[]
}

export default function SourcePreview({ children }: { children: React.ReactNode }) {
  const { download, isDownloading, variables } = useDownloadFile()
  const [open, setOpen] = useState(false)
  const { openTab } = useWorkspace()
  const { openDocxFile, isOpening, docxDocumentId } = useDocxFile({
    callback(documentId) {
      openTab({ documentId: documentId })
      setOpen(false)
    },
  })

  const { addAttachment } = useComposeStore((state) => state)
  const sources = useMemo(() => {
    if (typeof children !== "string") {
      console.error("SourcePreview: Expected children to be a JSON string, received:", typeof children)
      return []
    }
    try {
      const parsed = JSON.parse(children)

      if (parsed && typeof parsed === "object" && Array.isArray(parsed.searched_documents)) {
        return parsed.searched_documents as SearchedDocument[]
      }

      return []
    } catch (error) {
      console.error("SourcePreview: Failed to parse children JSON string:", error)
      return []
    }
  }, [children])

  const handleAddSource = (document: SearchedDocument) => {
    if (document.name && document.document_id) {
      addAttachment({
        type: "file",
        documentId: document.document_id,
        name: document.name,
        virtual_path: document.path,
        status: "completed",
      })
    } else {
      console.error("SourcePreview: Could not add source with invalid name or document_id:", document)
    }
  }

  const getFolderPath = (path: string) => {
    const parts = path.split("/")
    parts.pop() // Remove the file name
    return "/" + parts.slice(1).join("/") || "/"
  }

  const handleOpen = (document: SearchedDocument) => {
    if (document.name.endsWith(".docx")) {
      openDocxFile({ documentId: document.document_id, filePath: document.path })
    } else {
      openTab({ documentId: document.document_id, mode: "both" })
    }
  }

  const handleDownload = (document: SearchedDocument) => {
    download([document.document_id])
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger className="cursor-pointer" asChild>
        <Button variant="link" className="px-4 mt-2 h-max [&_svg]:size-5 font-semibold text-gray-500">
          <IconFiles />
          Sources
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-3xl gap-0" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>Sources</DialogTitle>
        </DialogHeader>
        <div className="space-y-2 max-h-[60vh] overflow-y-auto pr-2 bg-gray-100 py-4 rounded-xl">
          {sources.length > 0 ? (
            sources.map((document, index) => (
              <div
                key={document.document_id || index}
                className="flex items-center justify-between gap-3 rounded-md bg-white border border-gray-200 px-3 py-5 hover:bg-gray-50 m-2">
                <div className="flex items-center gap-3 overflow-hidden">
                  <FileTypeIcon name={document.name} className="h-5 w-5 text-gray-500 flex-shrink-0" />
                  <div className="flex flex-col min-w-0">
                    <span className="text-sm text-gray-700 truncate" title={document.name}>
                      {document.name}
                    </span>
                    <span className="text-xs text-gray-500 truncate" title={document.path}>
                      {getFolderPath(document.path)}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1 flex-shrink-0">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 gap-1 hover:bg-gray-300"
                    aria-label={`Add source ${document.name}`}
                    onClick={() => handleAddSource(document)}>
                    <IconPlus className="h-4 w-4" />
                    <span>Add to chat</span>
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 gap-1 hover:bg-gray-300"
                    onClick={() => handleOpen(document)}
                    aria-label={`Open ${document.name}`}>
                    {isOpening && docxDocumentId === document.document_id ? (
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
                    disabled={isDownloading && variables?.includes(document.document_id)}
                    aria-label={`Download source ${document.name}`}>
                    {isDownloading && variables?.includes(document.document_id) ? (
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
