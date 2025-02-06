"use client"

import React, { useState, useRef } from "react"
import Image from "next/image"
import { useRouter } from "next/navigation"
import { useFileManager } from "@/hooks/use-file-manager"
import { useIndexedDB } from "@/hooks/use-indexed-db"
import { useToast } from "@/hooks/use-toast"
import { S3Folder, uploadFilesToS3 } from "@/services/uploadService"
import { ArrowRight, ArrowUpIcon, PaperclipIcon, X } from "lucide-react"

import { ActionCard } from "@/components/home/ActionCard"
// import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { validateFiles } from "@/lib/fileUtils"
import SearchBar from "@/components/shared/SearchBar"

export default function HomePage() {
  const router = useRouter()
  const [message, setMessage] = useState("")
  const [uploadingFiles, setUploadingFiles] = useState([])
  const [attachedFiles, setAttachedFiles] = useState([])
  const [isUploading, setIsUploading] = useState(false)
  const { saveFiles } = useIndexedDB()
  const { toast } = useToast()
  const { files, isLoading } = useFileManager(S3Folder.TEMPLATES)
  const fileInputRef = useRef(null)

  const handleFileAttachment = async (e) => {
    const { validFiles, hasInvalidFiles } = validateFiles(e.target.files)

    if (hasInvalidFiles) {
      toast({
        title: "Invalid file type",
        description: "Only .doc, .docx, .txt, and .md files are allowed.",
        variant: "destructive",
      })
    }

    if (validFiles.length === 0) return

    setIsUploading(true)
    setUploadingFiles(
      validFiles.map((file) => ({
        file,
        progress: 0,
        status: "pending",
      })),
    )

    try {
      const fileUploads = validFiles.map((file) => {
        const newFile = new File([file], `${S3Folder.CHAT_UPLOADS}/${file.name}`, { type: file.type })
        return newFile
      })

      await uploadFilesToS3(
        fileUploads,
        (fileName, progress) => {
          const originalFileName = fileName.replace(`${S3Folder.CHAT_UPLOADS}/`, "")
          setUploadingFiles((current) =>
            current.map((f) => (f.file.name === originalFileName ? { ...f, progress } : f)),
          )
        },
        (fileName) => {
          const originalFileName = fileName.replace(`${S3Folder.CHAT_UPLOADS}/`, "")
          setUploadingFiles((current) =>
            current.map((f) => (f.file.name === originalFileName ? { ...f, status: "completed" } : f)),
          )
          setAttachedFiles((prev) => [...prev, validFiles.find((file) => file.name === originalFileName)])
        },
        (error) => {
          console.error("Upload error:", error)
          toast({
            variant: "destructive",
            title: "Upload failed",
            description: "There was an error uploading your files.",
          })
        },
      )
    } catch (error) {
      // Error handling is already done in the onError callback
    } finally {
      setIsUploading(false)
    }
  }

  const handleFileDelete = (fileName) => {
    setAttachedFiles((prev) => prev.filter((file) => file.name !== fileName))
    setUploadingFiles((prev) => prev.filter((file) => file.file.name !== fileName))
  }

  const handleSubmit = async (e) => {
    console.log("handleSubmit", e)
    if (e && e.preventDefault) {
      e.preventDefault();
    }
    if (!message.trim() && attachedFiles.length === 0) return
    console.log("HERE!")

    try {
      sessionStorage.setItem("initialMessage", message)
      if (attachedFiles.length > 0) {
        await saveFiles(attachedFiles)
      }
      console.log("FINAL", message)
      router.push("/chat")
    } catch (error) {
      console.error("Error saving files:", error)
      toast({
        title: "Error",
        description: "There was an error processing your request.",
        variant: "destructive",
      })
    }
  }

  const handleTemplateClick = async (fileName) => {
    try {
      if (attachedFiles.length > 0) {
        await saveFiles(attachedFiles)
      }
      router.push(`/chat?template=${encodeURIComponent(fileName)}`)
    } catch (error) {
      console.error("Error processing template click:", error)
      toast({
        title: "Error",
        description: "There was an error processing your request.",
        variant: "destructive",
      })
    }
  }

  return (
    <div className="p-6 px-8 my-44">
      <div className="max-w-4xl mx-auto space-y-8">
        {/* Header section */}
        <div className="space-y-2">
          <div className="relative">
            <div className="absolute -top-10 -left-10">
              <Image src="/tyce-logo-blue-bg.svg" alt="Tyce" width={60} height={60} />
            </div>
            <div className="flex items-center gap-2">
              <h1 className="text-4xl font-bold leading-normal">
                Good evening, <span className="text-blue-600">Lylia</span>
              </h1>
            </div>
          </div>
          <p className="text-zinc-600 text-base font-medium">
            Close your next deal by leveraging the power of your data.
          </p>
        </div>

        <SearchBar
          message={message}
          setMessage={setMessage}
          onSubmit={handleSubmit}
          isUploading={isUploading}
          fileInputRef={fileInputRef}
        />

        <input
          id="file-upload"
          type="file"
          className="hidden"
          multiple
          accept=".doc,.docx,.txt,.md"
          onChange={handleFileAttachment}
          ref={fileInputRef}
        />

        {uploadingFiles.length > 0 && (
          <div className="mt-4 space-y-2">
            {uploadingFiles.map((file) => (
              <div key={file.file.name} className="bg-gray-50 rounded-lg p-2">
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center space-x-2">
                    <Image src="/attachment.svg" alt="Document" width={16} height={16} />
                    <span className="text-sm text-gray-600">{file.file.name}</span>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleFileDelete(file.file.name)}
                    className="text-gray-500 hover:text-gray-900">
                    <X className="h-4 w-4" />
                  </Button>
                </div>
                <Progress value={file.progress} className="h-2" />
              </div>
            ))}
          </div>
        )}

        {/* Cards grid */}
        <div className="grid md:grid-cols-3 gap-4">
          <ActionCard
            title="Generate"
            description="a document from a template"
            onClick={() => handleTemplateClick(files[0]?.name)}
            disabled={!files[0]?.name}
          />

          <ActionCard
            title="Explore"
            description="opportunities for new deals"
            onClick={() => router.push("/opportunities")}
          />

          <ActionCard title="Get Insights" description="from client transcripts & notes" onClick={handleSubmit} />
        </div>
      </div>
    </div>
  )
}
