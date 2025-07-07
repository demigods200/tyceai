"use client"

import { useMemo, useState } from "react"
import useDownloadFile from "@/hooks/use-download-file"
import usePendingAttachmentsStore from "@/hooks/use-pending-attachments-store"
import useTabs from "@/hooks/use-tabs"
import { deleteFileFromKnowledgeBase, TyceFile, uploadToKnowledgeBase } from "@/services/allServices"
import { IconChevronRight, IconDownload, IconFile, IconFileText, IconLoader2, IconPlus } from "@tabler/icons-react"
import { useMutation } from "@tanstack/react-query"

import apiClient from "@/lib/ky"
import { Button } from "../ui/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "../ui/dialog"

export default function SourcePreview({ children }: { children: React.ReactNode }) {
  const { download, isDownloading, variables } = useDownloadFile()
  const [open, setOpen] = useState(false)
  const { openTab } = useTabs()
  const {
    mutate,
    isPending,
    variables: openVariables,
  } = useMutation({
    mutationFn: async ({ filePath }: { filePath: string }) => {
      if (!filePath.endsWith(".docx")) {
        return openTab(filePath)
      }
      let content = ""
      const response = await apiClient
        .post("document/convert", {
          json: { path: filePath },
        })
        .json<{ document: Record<string, unknown> }>()
      content = JSON.stringify(response.document)
      const fileName = filePath.split("/").at(-1)!.replace(".docx", `.${TyceFile.Document}`)
      const fileLocation = filePath.split("/").slice(0, -1).join("/")
      const file = new File([content], fileName, { type: "application/json" })
      const { file_path } = await uploadToKnowledgeBase(file, fileLocation)
      await deleteFileFromKnowledgeBase(filePath, false)
      openTab(file_path)
      setOpen(false)
    },
  })

  const addPendingSource = usePendingAttachmentsStore((state) => state.addPendingSource)

  const getFilename = (path: string) => {
    if (!path) return "Invalid source"
    return path.split("/").pop()!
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

  const handleAddSource = (sourcePath: string) => {
    const filename = getFilename(sourcePath)
    if (filename !== "Invalid source") {
      addPendingSource({ name: filename, path: sourcePath })
    } else {
      console.error("SourcePreview: Could not add invalid source path:", sourcePath)
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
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
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 gap-1 hover:bg-gray-300"
                    onClick={() => {
                      mutate({ filePath: source })
                    }}
                    aria-label={`Open ${getFilename(source)}`}>
                    {isPending && openVariables.filePath === source ? (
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
                    onClick={() => download([source])}
                    disabled={isDownloading && variables?.includes(source)}
                    aria-label={`Download source ${getFilename(source)}`}>
                    {isDownloading && variables?.includes(source) ? (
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
