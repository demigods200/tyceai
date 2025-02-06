"use client"

import React, { useState } from "react"
import Image from "next/image"
import { useRouter } from "next/navigation"
import { ArrowRight, PaperclipIcon, ArrowUpIcon, X } from "lucide-react"
import { useFileManager } from "@/hooks/use-file-manager"
import { useIndexedDB } from "@/hooks/use-indexed-db"
import { useToast } from "@/hooks/use-toast"
import { S3Folder, uploadFilesToS3 } from "@/services/uploadService"

// import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { Textarea } from "@/components/ui/textarea"
import { validateFiles } from "@/lib/fileUtils"
import { ActionCard } from "@/components/home/ActionCard"

export default function HomePage() {
  const router = useRouter()
  const [message, setMessage] = useState("")
  const [uploadingFiles, setUploadingFiles] = useState([])
  const [attachedFiles, setAttachedFiles] = useState([])
  const [isUploading, setIsUploading] = useState(false)
  const { saveFiles } = useIndexedDB()
  const { toast } = useToast()
  const { files, isLoading } = useFileManager(S3Folder.TEMPLATES)

  const formatTemplateName = (fileName) => {
    return fileName
      .replace(/\.[^/.]+$/, "") // Remove extension
      .replace(/-/g, " ") // Replace hyphens with spaces
      .replace(/Template/gi, "") // Remove "Template" word
      .trim()
  }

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
    e?.preventDefault()
    if (!message.trim() && attachedFiles.length === 0) return

    try {
      sessionStorage.setItem("initialMessage", message)
      if (attachedFiles.length > 0) {
        await saveFiles(attachedFiles)
      }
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
          <p className="text-zinc-600 text-base font-medium">Close your next deal by leveraging the power of your data.</p>
        </div>

        {/* Search bar */}
        <div className="relative">
          <Textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="How can Tyce help you today?"
            className="min-h-6 max-h-12 w-full px-4 bg-indigo-50 border-2 border-white rounded-full text-base resize-none shadow-[inset_10px_10px_30px_0px_rgba(212,229,255,0.40)] placeholder:text-neutral-700 placeholder:text-base"
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault()
                handleSubmit()
              }
            }}
          />
          <div className="absolute right-4 top-1 flex items-center justify-center">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => document.getElementById("file-upload").click()}>
              <div className="w-7 h-7 bg-white rounded-full shadow-[4px_4px_15px_0px_rgba(0,0,0,0.10)] flex items-center justify-center">
                <Image src="/attachment.svg" alt="Attach file" width={14} height={14} />
              </div>
            </Button>
            <Button
              variant="ghost"
              type="submit"
              size="icon"
              disabled={isUploading}
              onClick={handleSubmit}>
              <div className="w-7 h-7 bg-white rounded-full shadow-[4px_4px_15px_0px_rgba(0,0,0,0.10)] flex items-center justify-center">
                <Image src="/arrow-up.svg" alt="Send message" width={14} height={14} />
              </div>
            </Button>
          </div>
        </div>

        <input
          id="file-upload"
          type="file"
          className="hidden"
          multiple
          accept=".doc,.docx,.txt,.md"
          onChange={handleFileAttachment}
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
            onClick={() => router.push('/opportunities')}
          />

          <ActionCard
            title="Get Insights"
            description="from client transcripts & notes"
            onClick={handleSubmit}
          />
        </div>
      </div>
    </div>
  )
}
