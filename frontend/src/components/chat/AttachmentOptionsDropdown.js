import { useState } from "react"
import { getAllowedExtensions, S3Folder } from "@/services/s3Service"
import { FileJsonIcon, PaperclipIcon } from "lucide-react"
import { BookOpenIcon } from "metal-icons/24/outline"
import { createPortal } from "react-dom"

import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import apiClient from "@/lib/ky"
import GoogleDrivePicker from "../file-manager/GoogleDrivePicker"
import { FileSelectorDialog } from "./FileSelectorDialog"

/**
 * @param {Object} param0
 * @param {(files: File[]) => void} param0.addAttachments
 */
export function AttachmentOptionsDropdown({ addAttachments: setFiles }) {
  const [isOpen, setIsOpen] = useState(false)
  const [showGoogleDrive, setShowGoogleDrive] = useState(false)
  const [showKnowledgeBase, setShowKnowledgeBase] = useState(false)

  const acceptedExtensions = getAllowedExtensions(S3Folder.CHAT_UPLOADS_ORIGINAL)
    .map((ext) => `.${ext}`)
    .join(",")

  return (
    <>
      <Popover open={isOpen} onOpenChange={setIsOpen}>
        <PopoverTrigger asChild>
          <Button variant="default" size="sm" className="bg-transparent text-black font-semibold hover:bg-white">
            <span className="text-blue-500">@</span>
            Add
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-48 p-2" align="start">
          <div className="flex flex-col gap-1">
            <Button variant="ghost" className="w-full justify-start gap-2 px-2" onClick={() => { }}>
              <FileJsonIcon className="h-4 w-4 text-blue-500" />
              Edit File
            </Button>
            <Button
              variant="ghost"
              className="w-full justify-start gap-2 px-2"
              onClick={() => setShowKnowledgeBase(true)}>
              <BookOpenIcon color="#0061FD" />
              Knowledge Base
            </Button>
            <Button
              variant="ghost"
              className="w-full justify-start gap-2 px-2"
              onClick={() => setShowGoogleDrive(true)}>
              Google Drive
            </Button>
            <Button variant="ghost" className="relative w-full justify-start gap-2 px-2">
              <PaperclipIcon color="#0061FD" />
              <input
                id="file-upload"
                type="file"
                className="absolute inset-0 opacity-0"
                multiple
                accept={acceptedExtensions}
                onChange={(e) => {
                  const files = []
                  for (let idx = 0; idx < e.target.files.length; idx++) {
                    const file = e.target.files.item(idx)
                    files.push(file)
                  }
                  setFiles(files)
                  setIsOpen(false)
                }}
              />
              Local File
            </Button>
          </div>
        </PopoverContent>
      </Popover>
      {showGoogleDrive &&
        createPortal(
          <GoogleDrivePicker
            title="Select file to attach"
            onClose={() => setShowGoogleDrive(false)}
            onPick={async (googleFiles) => {
              const files = googleFiles.map(async (file) => {
                const response = await apiClient.post("google/files/download", {
                  json: {
                    file_id: file.id,
                    is_folder: file.type === "folder",
                    path: "",
                    export: file.mimeType.startsWith("application/vnd.google-apps"),
                    mime_type: file.mimeType,
                  },
                })
                if (file.mimeType.startsWith("application/vnd.google-apps")) {
                  file.name += ".docx"
                }
                const content = await response.blob()
                return new File([content], file.name, { type: content.type })
              })
              const processedFiles = await Promise.all(files)
              setFiles(processedFiles)
              setShowGoogleDrive(false)
            }}
          />,
          document.body,
        )}

      <FileSelectorDialog
        folder={S3Folder.KNOWLEDGE_BASE_UPLOADS}
        onApply={async (file) => {
          const searchParams = new URLSearchParams()
          searchParams.set("key", file.path)
          const response = await apiClient.post("knowledge-base-document/download", { searchParams })
          const content = await response.blob()
          const finalFile = new File([content], file.name, { type: content.type })
          setFiles([finalFile])
        }}
        isOpen={showKnowledgeBase}
        onOpenChange={setShowKnowledgeBase}
      />
    </>
  )
}
