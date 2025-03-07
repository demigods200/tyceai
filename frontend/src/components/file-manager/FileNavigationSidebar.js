"use client"

import { S3Folder, S3FolderExtensions } from "@/services/s3Service"
import { FolderIcon, PlusIcon, UploadIcon } from "lucide-react"

import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { ScrollArea } from "@/components/ui/scroll-area"
import { apiClient } from "@/lib/http"
import { cn } from "@/lib/utils"
import { GoogleDrivePicker } from "./GoogleDrivePicker"

export default function FileNavigationSidebar({
  baseFolder,
  setBaseFolder,
  currentPath,
  rootFolders,
  onPathChange,
  onCreateFolder,
  onFileUpload,
}) {
  return (
    <div
      className="w-64 border-2 border-white rounded-xl bg-white"
      style={{
        boxShadow: "var(--glass-shadow)",
      }}>
      <div className="p-4">
        <Popover>
          <PopoverTrigger asChild>
            <Button className="w-full mb-4 justify-start gap-2" variant="primary-outline" size="sm">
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
                    New Folder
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
                  accept={S3FolderExtensions[baseFolder]?.map((ext) => `.${ext}`).join(",")}
                />
                <UploadIcon />
                File Upload
              </Button>
            </div>
          </PopoverContent>
        </Popover>

        <Button
          variant="ghost"
          className={cn("h-12 w-full justify-start font-bold", currentPath.length === 0 && "bg-[#EAF2FF]")}
          onClick={() => onPathChange([])}>
          All
        </Button>
        <GoogleDrivePicker
          variant="ghost"
          title="Select File/Folder to Import"
          onPick={async (files) => {
            const filesToImport = files.map((file) => ({
              file_id: file.id,
              is_folder: file.type === "folder",
              export: file.mimeType.startsWith("application/vnd.google-apps"),
              path: [baseFolder, ...currentPath, file.name].join("/"),
            }))
            await apiClient.post("/google/files/import", filesToImport)
          }}
          className={cn("h-12 w-full justify-start font-bold", currentPath.length === 0 && "bg-[#EAF2FF]")}>
          Google Drive
        </GoogleDrivePicker>
        <Accordion type="single" collapsible defaultValue="folders">
          <AccordionItem value="folders" className="border-b-0">
            <AccordionTrigger className="border-b font-bold">Folders</AccordionTrigger>
            <AccordionContent>
              <ScrollArea>
                <div className="space-y-2 mt-2">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setBaseFolder(S3Folder.KNOWLEDGE_BASE_UPLOADS)}
                    className={cn(
                      "h-12 w-full justify-start [&_svg]:size-6",
                      baseFolder === S3Folder.KNOWLEDGE_BASE_UPLOADS && "bg-[#EAF2FF]",
                    )}>
                    <FolderIcon className="size-6" />
                    Projects
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setBaseFolder(S3Folder.TEMPLATES)}
                    className={cn(
                      "h-12 w-full justify-start [&_svg]:size-6",
                      baseFolder === S3Folder.TEMPLATES && "bg-[#EAF2FF]",
                    )}>
                    <FolderIcon className="size-6" />
                    Templates
                  </Button>
                </div>
              </ScrollArea>
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      </div>
    </div>
  )
}
