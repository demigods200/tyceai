"use client"

import { useMemo } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import useDownloadFile from "@/hooks/use-download-file"
import usePendingAttachmentsStore from "@/hooks/use-pending-attachments-store"
import useTabs from "@/hooks/use-tabs"
import { IconChevronRight, IconDownload, IconFile, IconFileText, IconLoader2, IconPlus } from "@tabler/icons-react"

import { Button } from "../ui/button"
import { Dialog, DialogClose, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "../ui/dialog"

export default function SourcePreview({ children }) {
  const { download, isDownloading, variables } = useDownloadFile()
  const searchParams = useSearchParams()
  const { openTab } = useTabs()
  const router = useRouter()

  const getDocumentLink = (filePath) => {
    const params = new URLSearchParams(searchParams.toString())
    if (!params.get("mode")) {
      params.set("mode", "editor")
    } else if (params.get("mode") === "chat") {
      params.set("mode", "both")
    }
    if (filePath) {
      params.set("documentUrl", filePath)
    } else {
      params.delete("documentUrl")
    }
    return `/workspace?${params.toString()}`
  }

  const addPendingSource = usePendingAttachmentsStore((state) => state.addPendingSource)

  const getFilename = (path) => {
    if (!path || typeof path !== "string") return "Invalid source"
    return path.split("/").pop()
  }

  const sources = useMemo(() => {
    if (typeof children !== "string") {
      console.error("SourcePreview: Expected children to be a JSON string, received:", typeof children)
      return []
    }
    try {
      const parsed = JSON.parse(children)
      return Array.isArray(parsed) ? parsed : []
    } catch (error) {
      console.error("SourcePreview: Failed to parse children JSON string:", error)
      return []
    }
  }, [children])

  const handleAddSource = (sourcePath) => {
    const filename = getFilename(sourcePath)
    if (filename !== "Invalid source") {
      addPendingSource({ name: filename, path: sourcePath })
    } else {
      console.error("SourcePreview: Could not add invalid source path:", sourcePath)
    }
  }

  return (
    <Dialog>
      <DialogTrigger className="cursor-pointer" asChild>
        <Button variant="link" className="font-bold gap-0 p-0 h-max">
          Sources <IconChevronRight />
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl gap-0" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>Sources</DialogTitle>
        </DialogHeader>
        <div className="space-y-2 max-h-[60vh] overflow-y-auto pr-2 bg-gray-100 py-4 rounded-xl">
          {sources.length > 0 ? (
            sources.map((source, index) => (
              <div
                key={index}
                className="flex items-center justify-between gap-3 rounded-md bg-white border border-gray-200 px-3 py-5 hover:bg-gray-50 m-2">
                <div className="flex items-center gap-3 overflow-hidden">
                  <IconFileText className="h-5 w-5 text-gray-500 flex-shrink-0" />
                  <span className="text-sm text-gray-700 truncate" title={getFilename(source)}>
                    {getFilename(source)}
                  </span>
                </div>
                <div className="flex items-center gap-1 flex-shrink-0">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 gap-1 hover:bg-gray-300"
                    aria-label={`Add source ${getFilename(source)}`}
                    onClick={() => handleAddSource(source)}>
                    <IconPlus className="h-4 w-4" />
                    <span>Add</span>
                  </Button>
                  <DialogClose asChild>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 gap-1 hover:bg-gray-300"
                      onClick={() => {
                        openTab(source)
                        // router.replace(getDocumentLink(source))
                      }}
                      aria-label={`Open ${getFilename(source)}`}>
                      <IconFile className="size-4" />
                      <span>Open</span>
                    </Button>
                  </DialogClose>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 gap-1 hover:bg-gray-300"
                    onClick={() => download([source])}
                    disabled={isDownloading && variables.includes(source)}
                    aria-label={`Download source ${getFilename(source)}`}>
                    {isDownloading && variables.includes(source) ? (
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
