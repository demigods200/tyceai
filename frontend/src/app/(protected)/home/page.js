"use client"

import React, { useState } from "react"
import Image from "next/image"
import { useRouter } from "next/navigation"
import { useFileManager } from "@/hooks/use-file-manager"
import { useIndexedDB } from "@/hooks/use-indexed-db"
import { useToast } from "@/hooks/use-toast"
import { USER_ROLES, useUserRole } from "@/hooks/use-user-role"
import { S3Folder, uploadFilesToS3 } from "@/services/uploadService"
import { X } from "lucide-react"

import { CheckFeatureFlag } from "@/components/demo/CheckFeatureFlag"
import { SimilarProjects } from "@/components/demo/SimilarProjects"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { Textarea } from "@/components/ui/textarea"
import { validateFiles } from "@/lib/fileUtils"

export default function HomePage() {
  const router = useRouter()
  const [message, setMessage] = useState("")
  const [uploadingFiles, setUploadingFiles] = useState([])
  const [attachedFiles, setAttachedFiles] = useState([])
  const [isUploading, setIsUploading] = useState(false)
  const { saveFiles } = useIndexedDB()
  const { toast } = useToast()
  const { files, isLoading } = useFileManager(S3Folder.TEMPLATES)
  const role = useUserRole()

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

  const staticButtons = role === USER_ROLES.DEMO_USER ? ["RFP", "Pricing", "Marketing"] : []

  return (
    <main className="flex-1 overflow-auto">
      <div className="max-w-4xl w-full mx-auto p-8">
        <div className="mt-8 text-center">
          <div className="mx-auto max-w-2xl">
            <Image src="/tyce-logo.svg" alt="Tyce" width={100} height={100} className="mx-auto mb-8" />
            <h2 className="text-2xl font-semibold">Hi Lylia, I&apos;m Tyce, your AI Sales Partner.</h2>
            <p className="mt-2 text-2xl font-semibold">I&apos;m here to help you sell projects.</p>

            <div className="mt-6 flex flex-wrap justify-center gap-4">
              {isLoading
                ? // Show skeleton loaders for all buttons while loading
                  [...Array(staticButtons.length + 3)].map((_, index) => (
                    <div
                      key={`skeleton-${index}`}
                      className="h-10 w-16 bg-gray-300 animate-pulse rounded-md"
                    />
                  ))
                : // Show all buttons once loading is complete
                  [
                    ...staticButtons.map((text) => ({
                      id: text,
                      name: text,
                      isStatic: true,
                      path: `static-${text}`, // Add unique path for static buttons
                    })),
                    ...files,
                  ].map((item) => (
                    <Button
                      key={item.path}
                      variant="secondary"
                      onClick={item.isStatic ? undefined : () => handleTemplateClick(item.name)}
                      className="bg-gray-700 text-white hover:bg-gray-600 shadow-md transition-all duration-200 ease-in-out transform hover:scale-105">
                      {item.isStatic ? item.name : formatTemplateName(item.name)}
                    </Button>
                  ))}
            </div>

            <div className="mt-8">
              <form onSubmit={handleSubmit} className="relative">
                <Textarea
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Ask a question or perform an action on any document"
                  className="min-h-[80px] pr-12 resize-none"
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault()
                      handleSubmit()
                    }
                  }}
                />
                <Button
                  variant="ghost"
                  type="submit"
                  size="icon"
                  disabled={isUploading}
                  className="absolute top-1 right-1 disabled:opacity-50 disabled:cursor-not-allowed">
                  <Image src="/send.svg" alt="Send" width={16} height={16} />
                  <span className="sr-only">{isUploading ? "Uploading files..." : "Send message"}</span>
                </Button>
              </form>
              <div>
                <div className="bg-gray-50 rounded-lg">
                  <label htmlFor="file-upload">
                    <Button
                      variant="secondary"
                      className="w-full h-12 text-[#828282] flex justify-start items-center rounded-t-none border-b border-gray-200"
                      onClick={() => document.getElementById("file-upload").click()}>
                      <Image src="/paperclip.svg" alt="Attach" width={16} height={16} className="mr-2" />
                      Add documents (meeting notes, client briefings) to start a new project
                    </Button>
                  </label>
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
                      {uploadingFiles.map((file, index) => (
                        <div key={file.file.name} className="bg-gray-50 rounded-lg p-2">
                          <div className="flex items-center justify-between mb-1">
                            <div className="flex items-center space-x-2">
                              <Image src="/document.svg" alt="Document" width={16} height={16} />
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
                </div>
              </div>
            </div>

            <CheckFeatureFlag eligibleRoles={[USER_ROLES.DEMO_USER]}>
              <SimilarProjects />
            </CheckFeatureFlag>
          </div>
        </div>
      </div>
    </main>
  )
}
