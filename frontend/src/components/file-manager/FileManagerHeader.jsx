"use client"

import { useState } from "react"
import dynamic from "next/dynamic"
import { useRouter } from "next/navigation"
import { S3FolderExtensions } from "@/services/s3Service"
import { HardDriveDownloadIcon } from "lucide-react"
import { DocumentIcon, DocumentsIcon, FolderIcon, PlusIcon, UploadIcon } from "metal-icons/24/outline"
import { generateSlug } from "random-word-slugs"
import { createPortal } from "react-dom"

import { TyceFile } from "@/lib/fileUtils"
import { apiClient } from "@/lib/http"
import { Button } from "../ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "../ui/dialog"
import { Input } from "../ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover"
import GettingStartedDoc from "./getting-started.json"

const GoogleDrivePicker = dynamic(() => import("./GoogleDrivePicker"), {
  ssr: false,
})

export default function FileManagerHeader({ currentPath, onFileUpload, onCreateFolder }) {
  const router = useRouter()
  const [showGoogleDrive, setShowGoogleDrive] = useState(false)

  return (
    <div className="flex items-center justify-between mb-4 gap-4">
      <h1 className="flex-1 text-3xl font-bold">Knowledge</h1>
      <Popover>
        <PopoverTrigger asChild>
          <Button className="justify-start gap-2" variant="primary-outline" size="sm">
            <UploadIcon />
            Upload
          </Button>
        </PopoverTrigger>
        <PopoverContent className="p-0 w-56">
          <div className="flex flex-col">
            <Dialog>
              <DialogTrigger asChild>
                <Button className="w-full justify-start gap-4" variant="ghost" disabled>
                  <FolderIcon />
                  Folder Upload
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Create Folder</DialogTitle>
                </DialogHeader>
                <form
                  id="create-folder"
                  className="px-4 mb-2"
                  onSubmit={(e) => {
                    e.preventDefault()
                    const formData = new FormData(e.target)
                    const folderName = formData.get("name").toString()
                    if (folderName) {
                      onCreateFolder(folderName)
                    }
                  }}>
                  <Input name="name" minLength={1} />
                </form>
                <DialogFooter>
                  <DialogClose asChild>
                    <Button variant="outline" size="wide">
                      Cancel
                    </Button>
                  </DialogClose>
                  <DialogClose asChild>
                    <Button type="submit" form="create-folder" variant="primary-outline" size="wide">
                      Create
                    </Button>
                  </DialogClose>
                </DialogFooter>
              </DialogContent>
            </Dialog>
            <Button className="relative w-full justify-start gap-4" variant="ghost">
              <input
                type="file"
                className="absolute inset-0 opacity-0"
                onChange={(e) => onFileUpload(e.target.files, currentPath)}
                multiple
                accept={S3FolderExtensions[currentPath.at(0)]?.map((ext) => `.${ext}`).join(",")}
              />
              <UploadIcon />
              File Upload
            </Button>
            <Button
              variant="ghost"
              title="Select File/Folder to Import"
              onClick={() => setShowGoogleDrive(true)}
              className="w-full gap-4 justify-start">
              <HardDriveDownloadIcon />
              Google Drive
            </Button>
          </div>
        </PopoverContent>
      </Popover>
      <Popover>
        <PopoverTrigger asChild>
          <Button className="justify-start gap-2" variant="primary-outline" size="sm">
            <PlusIcon />
            New
          </Button>
        </PopoverTrigger>
        <PopoverContent className="p-0 w-56">
          <div className="flex flex-col">
            <Dialog>
              <DialogTrigger asChild>
                <Button className="w-full justify-start gap-4" variant="ghost">
                  <FolderIcon />
                  Folder
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Create Folder</DialogTitle>
                </DialogHeader>
                <form
                  id="create-folder"
                  className="px-4 mb-2"
                  onSubmit={(e) => {
                    e.preventDefault()
                    const formData = new FormData(e.target)
                    const folderName = formData.get("name").toString()
                    if (folderName) {
                      onCreateFolder(folderName)
                    }
                  }}>
                  <Input name="name" minLength={1} />
                </form>
                <DialogFooter>
                  <DialogClose asChild>
                    <Button variant="outline" size="wide">
                      Cancel
                    </Button>
                  </DialogClose>
                  <DialogClose asChild>
                    <Button type="submit" form="create-folder" variant="primary-outline" size="wide">
                      Create
                    </Button>
                  </DialogClose>
                </DialogFooter>
              </DialogContent>
            </Dialog>
            <Button
              className="relative w-full justify-start gap-4"
              variant="ghost"
              onClick={async () => {
                const slug = generateSlug(2, {
                  format: "Title",
                  partsOfSpeech: ["adjective", "noun"],
                  categories: {
                    adjective: ["appearance", "color", "condition", "personality", "size"],
                    noun: ["animals", "business", "food", "place", "technology", "thing"],
                  },
                })
                const tyceFile = new File(
                  [JSON.stringify(GettingStartedDoc, null, 2)],
                  `${slug}.${TyceFile.Document}`,
                  {
                    type: "application/json",
                  },
                )
                await onFileUpload([tyceFile], currentPath)
                router.push(
                  `/chat-editor?documentUrl=${encodeURIComponent([...currentPath, tyceFile.name].join("/"))}&isChatVisible=false`,
                )
              }}>
              <DocumentIcon />
              Document
            </Button>
            <Dialog>
              <DialogTrigger asChild>
                <Button className="w-full justify-start gap-4" variant="ghost">
                  <DocumentsIcon />
                  Template
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Create Template</DialogTitle>
                </DialogHeader>
                <form
                  id="create-template"
                  className="px-4 mb-2"
                  onSubmit={async (e) => {
                    e.preventDefault()
                    const formData = new FormData(e.target)
                    const file = formData.get("file")
                    const response = await apiClient.post("document/import", formData)
                    const tyceFile = new File(
                      [JSON.stringify(response.data.document, null, 2)],
                      file.name.replace(".docx", "." + TyceFile.DocumentTemplate),
                      {
                        type: "application/json",
                      },
                    )
                    await onFileUpload([tyceFile], currentPath)
                    router.push(
                      `/chat-editor?documentUrl=${encodeURIComponent([...currentPath, tyceFile.name].join("/"))}&isChatVisible=false`,
                    )
                  }}>
                  <label htmlFor="file" className="block text-sm mb-2">
                    Word Document:
                  </label>
                  <Input type="file" id="file" name="file" minLength={1} accept=".docx" />
                </form>
                <DialogFooter>
                  <DialogClose asChild>
                    <Button variant="outline" size="wide">
                      Cancel
                    </Button>
                  </DialogClose>
                  <DialogClose asChild>
                    <Button type="submit" form="create-template" variant="primary-outline" size="wide">
                      Create
                    </Button>
                  </DialogClose>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </PopoverContent>
      </Popover>
      {showGoogleDrive &&
        createPortal(
          <GoogleDrivePicker
            title="Select File/Folder to Import"
            onClose={() => setShowGoogleDrive(false)}
            onPick={async (files) => {
              const filesToImport = files.map((file) => ({
                file_id: file.id,
                is_folder: file.type === "folder",
                export: file.mimeType.startsWith("application/vnd.google-apps"),
                path: [...currentPath, file.name].join("/"),
              }))
              await apiClient.post("/google/files/import", filesToImport)
            }}
          />,
          document.body,
        )}
    </div>
  )
}
