import { useState } from "react"
import { useFileManager } from "@/hooks/use-file-manager"
import { DialogProps } from "@radix-ui/react-dialog"
import {
  IconCaretUpDownFilled,
  IconDots,
  IconDownload,
  IconFile,
  IconFolder,
  IconSearch,
  IconTrash,
} from "@tabler/icons-react"

import dayjs from "@/lib/dayjs"
import apiClient from "@/lib/ky"
import { cn } from "@/lib/utils"
import { Button } from "../ui/button"
import { Checkbox } from "../ui/checkbox"
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "../ui/dialog"
import { Input } from "../ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover"
import { Skeleton } from "../ui/skeleton"

type Props = {
  multiple?: boolean
  onPick: (files: File[]) => void
} & DialogProps

export default function KnowledgeBaseSelector({ multiple, onPick, ...props }: Props) {
  const [selectedFiles, setSelectedFiles] = useState<string[]>([])
  const [currentPath, setCurrentPath] = useState(["documents"])
  const { files, handleDelete, handleDownload, isLoading } = useFileManager({
    path: currentPath,
    preProcessFile: undefined,
  })

  const onOpenChange = (open: boolean) => {
    if (!open) {
      setSelectedFiles([])
    }
    props.onOpenChange(open)
  }

  return (
    <Dialog {...props} onOpenChange={onOpenChange}>
      <DialogContent className="min-w-5/6 lg:min-w-3/5 max-h-[90vh] flex flex-col gap-0 p-0">
        <div className="px-6 pt-6 pb-0">
          <DialogHeader>
            <DialogTitle>Knowledge Base</DialogTitle>
          </DialogHeader>
          <div className="py-2">
            <div className="relative">
              <IconSearch className="absolute top-1/2 -translate-y-1/2 left-2 text-[#BDBDBD]" />
              <Input type="search" placeholder="Search a folder or file" className="rounded-full pl-10" />
            </div>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-6 bg-[#F6F7F8]">
          <div className="bg-white py-4 px-6 rounded-2xl">
            <div
              className={cn(
                "grid gap-6 items-center p-2 border-b border-neutral-200",
                multiple ? "grid-cols-[auto_1.5fr_1fr_auto]" : "grid-cols-[1.5fr_1fr_auto]",
              )}>
              {multiple && (
                <div className="place-items-center w-10">
                  <Checkbox
                    className="block"
                    checked={
                      (files.length > 0 && files.length === selectedFiles.length) ||
                      (selectedFiles.length > 0 ? "indeterminate" : false)
                    }
                    onCheckedChange={(checked) => {
                      if (!checked) {
                        setSelectedFiles([])
                      } else {
                        setSelectedFiles(files.map((file) => file.path))
                      }
                    }}
                  />
                </div>
              )}
              <div className="text-[#4f4f4f] font-medium flex items-center gap-2">
                Name <IconCaretUpDownFilled size={16} />
              </div>
              <div className="text-[#4f4f4f] font-medium flex items-center gap-2">
                Last Update <IconCaretUpDownFilled size={16} />
              </div>
              <div className="w-10"></div>
            </div>

            {isLoading &&
              new Array(5).fill(null).map((_, idx) => (
                <div
                  key={idx}
                  className={cn(
                    "grid gap-6 items-center py-3 px-2 hover:bg-[#f2f2f2]",
                    multiple ? "grid-cols-[auto_1.5fr_1fr_auto]" : "grid-cols-[1.5fr_1fr_auto]",
                  )}>
                  {multiple && (
                    <div className="place-items-center w-10">
                      <Checkbox className="block" checked={false} />
                    </div>
                  )}
                  <div className="place-items-center flex align-center gap-6">
                    <Skeleton className="size-10 rounded-md bg-neutral-300 select-none" />
                    <Skeleton className="h-5 w-2/3 bg-neutral-300 select-none" />
                  </div>
                  <div className="text-[#828282]">
                    <Skeleton className="h-5 w-1/4 bg-neutral-300 select-none" />
                  </div>
                  <div>
                    <Button variant="ghost" size="icon" className="text-[#828282]">
                      <IconDots className="h-5 w-5" />
                    </Button>
                  </div>
                </div>
              ))}

            {/* Table Rows */}
            {!isLoading &&
              files.map((file, i) => (
                <div
                  key={file.path + file.name}
                  className={cn(
                    "grid gap-6 items-center py-3 px-2 hover:bg-[#f2f2f2]",
                    selectedFiles.includes(file.path) && "bg-[#f2f2f2]",
                    multiple ? "grid-cols-[auto_1.5fr_1fr_auto]" : "grid-cols-[1.5fr_1fr_auto]",
                  )}
                  onDoubleClick={(e) => {
                    e.preventDefault()
                    if (file.isFolder) {
                      setSelectedFiles([])
                      setCurrentPath(currentPath.concat([file.path]))
                    } else {
                      // onFileSelect?.(file)
                    }
                  }}
                  onClick={(e) => {
                    e.preventDefault()
                    if (!e.shiftKey && !e.metaKey) {
                      if (selectedFiles.includes(file.path)) {
                        setSelectedFiles((oldFiles) => oldFiles.filter((fl) => fl !== file.path))
                      } else {
                        setSelectedFiles([file.path])
                      }
                    }
                    if (e.metaKey) {
                      if (selectedFiles.includes(file.path)) {
                        setSelectedFiles((oldFiles) => oldFiles.filter((fl) => fl !== file.path))
                      } else {
                        setSelectedFiles((oldFiles) => oldFiles.concat([file.path]))
                      }
                    }
                    if (e.shiftKey) {
                      const lastSelectedFile = selectedFiles.at(-1)
                      if (lastSelectedFile) {
                        setSelectedFiles((oldFiles) => {
                          const index = files.findIndex((file) => file.path === lastSelectedFile)
                          let fileSlice = index > i ? files.slice(i, index + 1) : files.slice(index, i + 1).reverse()
                          fileSlice = fileSlice.filter((file) => !oldFiles.includes(file.path))
                          return oldFiles.concat(fileSlice.map((file) => file.path))
                        })
                      } else {
                        setSelectedFiles([file.path])
                      }
                    }
                  }}>
                  {multiple && (
                    <div className="place-items-center w-10">
                      <Checkbox
                        className="block"
                        checked={selectedFiles.includes(file.path)}
                        onCheckedChange={(checked) => {
                          if (checked) {
                            setSelectedFiles((oldFiles) =>
                              oldFiles.includes(file.path) ? oldFiles : oldFiles.concat([file.path]),
                            )
                          } else {
                            setSelectedFiles((oldFiles) => oldFiles.filter((fl) => fl !== file.path))
                          }
                        }}
                        // stopPropagation() to prevent the row's click handler
                        onClick={(e) => e.stopPropagation()}
                      />
                    </div>
                  )}
                  <div className="place-items-center flex align-center gap-6">
                    <Button
                      size="icon"
                      variant="secondary"
                      className="rounded-md [&_svg]:size-5 [&_svg]:text-neutral-500">
                      {file.isFolder ? <IconFolder /> : <IconFile />}
                    </Button>
                    <span className="text-[#333333]">{file.name}</span>
                  </div>
                  <div className="text-[#828282]">{dayjs().to(file.uploadDate)}</div>
                  <div>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-[#828282]"
                          onClick={(e) => e.stopPropagation()}>
                          <IconDots className="h-5 w-5" />
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent align="end" className="flex flex-col w-40 p-0 rounded-xl">
                        {!file.isFolder && (
                          <Button
                            className="justify-start gap-4 rounded-b-xl"
                            variant="ghost"
                            onClick={(e) => {
                              e.stopPropagation()
                              handleDownload(file)
                            }}>
                            <IconDownload />
                            Download
                          </Button>
                        )}
                        <Button
                          className="justify-start gap-4 rounded-t-xl text-red-600 hover:text-red-600"
                          variant="ghost"
                          onClick={(e) => {
                            e.stopPropagation()
                            handleDelete(file)
                          }}>
                          <IconTrash />
                          Delete
                        </Button>
                      </PopoverContent>
                    </Popover>
                  </div>
                </div>
              ))}
          </div>
        </div>
        <DialogFooter className="p-4 border-t">
          <DialogClose asChild>
            <Button variant="outline">Close</Button>
          </DialogClose>
          <DialogClose asChild>
            <Button
              variant="primary"
              onClick={async () => {
                const files = [] as File[]
                for (const file of selectedFiles) {
                  console.log({ file })
                  const content = await apiClient
                    .post("knowledge-base-document/download", {
                      searchParams: { key: file },
                    })
                    .blob()
                  files.push(new File([content], file.split("/").at(-1), { type: content.type }))
                }
                onPick(files)
              }}>
              Select
            </Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
