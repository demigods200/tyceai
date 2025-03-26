"use client"

import React, { useState } from "react"
import Image from "next/image"
import { getAllowedExtensions, S3Folder } from "@/services/s3Service"

import { AttachmentOptionsDropdown } from "@/components/chat/AttachmentOptionsDropdown"
import { FileSelectorDialog } from "@/components/chat/FileSelectorDialog"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"

function SearchBar({
  message,
  placeholder,
  setMessage,
  onSubmit,
  isUploading,
  fileInputRef,
  onEditFileAttachmentChange,
  onKnowledgeBaseAttachmentChange,
  onLocalAttachmentChange,
  onGenerateDocument,
}) {
  const [isFileSelectorOpen, setIsFileSelectorOpen] = useState(false)
  const [mode, setMode] = useState("chat")
  const acceptedExtensions = getAllowedExtensions(S3Folder.CHAT_UPLOADS_ORIGINAL)
    .map((ext) => `.${ext}`)
    .join(",")

  const handleSubmit = (e) => {
    e.preventDefault()
    onSubmit(e, mode)
  }

  const handleKnowledgeBaseClick = () => {
    setIsFileSelectorOpen(true)
  }

  const handleFileSelectorClose = (file) => {
    setIsFileSelectorOpen(false)
    if (file) {
      onKnowledgeBaseAttachmentChange(file)
    }
  }

  const handleLocalFileClick = () => {
    fileInputRef.current?.click()
  }

  return (
    <div className="relative w-full bg-indigo-50 border-2 border-white rounded-xl shadow-[inset_10px_10px_30px_0px_rgba(212,229,255,0.40)]">
      <form onSubmit={handleSubmit} className="w-full flex flex-col">
        {/* Buttons at the top left */}
        <div className="flex gap-1 px-4 pt-3 pb-2">
          <AttachmentOptionsDropdown
            onEditFileClick={onEditFileAttachmentChange}
            onKnowledgeBaseClick={handleKnowledgeBaseClick}
            onLocalFileClick={handleLocalFileClick}
          />

          <div className="h-5 w-[1px] bg-gray-200 my-auto" />

          <Button
            type="button"
            variant="default"
            size="sm"
            className={cn(
              "bg-transparent text-black font-semibold hover:bg-white",
              mode === "knowledge" && "bg-blue-900",
            )}
            onClick={() => setMode((mode) => (mode !== "knowledge" ? "knowledge" : "chat"))}>
            <Image src="/knowledge-base-blue.svg" alt="Search Knowledge" width={16} height={16} className="mr-2" />
            Search
          </Button>

          <div className="h-5 w-[1px] bg-gray-200 my-auto" />

          <Button
            variant="default"
            size="sm"
            className="bg-transparent text-black font-semibold hover:bg-white"
            onClick={onGenerateDocument}>
            <Image src="/ai.svg" alt="Generate Document" width={16} height={16} className="mr-2" />
            Generate
          </Button>
        </div>

        <div className="relative px-4 pb-3">
          <input
            id="file-upload"
            type="file"
            className="hidden"
            multiple
            accept={acceptedExtensions}
            onChange={onLocalAttachmentChange}
            ref={fileInputRef}
          />
          <Textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={placeholder}
            className="min-h-[40px] h-14 w-full px-4 py-3 rounded-full text-base resize-none placeholder:text-neutral-700 placeholder:text-base focus-visible:ring-2 focus-visible:ring-offset-0 focus-visible:ring-blue-500"
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault()
                onSubmit(e, mode)
              }
            }}
          />
          <div className="absolute right-8 top-1/2 -translate-y-1/2 flex items-center justify-center">
            <Button
              variant="ghost"
              type="submit"
              size="icon"
              disabled={isUploading || !message}
              className="hover:bg-transparent">
              <div className="w-7 h-7 bg-white rounded-full shadow-[4px_4px_15px_0px_rgba(0,0,0,0.10)] flex items-center justify-center">
                <Image src="/arrow-up.svg" alt="Send message" width={14} height={14} />
              </div>
            </Button>
          </div>
        </div>
      </form>

      <FileSelectorDialog
        folder={S3Folder.KNOWLEDGE_BASE_UPLOADS}
        onApply={handleFileSelectorClose}
        isOpen={isFileSelectorOpen}
        onOpenChange={setIsFileSelectorOpen}
      />
    </div>
  )
}

export default SearchBar
