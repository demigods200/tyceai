"use client"

import { useEffect, useRef, useState } from "react"
import Image from "next/image"
import { useRouter, useSearchParams } from "next/navigation"
import { useChatStore } from "@/hooks/use-chat-store"
import { useFileManager } from "@/hooks/use-file-manager"
import { useToast } from "@/hooks/use-toast"
import { USER_ROLES, useUserRole } from "@/hooks/use-user-role"
import { S3Folder, uploadFilesToS3 } from "@/services/uploadService"
import { X } from "lucide-react"

import SearchBar from "@/components/shared/SearchBar"
import { withSuspense } from "@/components/shared/withSuspense"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { validateFiles } from "@/lib/fileUtils"
import { cn } from "@/lib/utils"
import { ChatMessage } from "./ChatMessage"
import { TemplatesDialogButton } from "./TemplatesDialogButton"

function ChatSection({ onSendMessage, containerClassName = "" }) {
  const { messages, isLoading, error } = useChatStore()
  const router = useRouter()
  const searchParams = useSearchParams()
  const [inputMessage, setInputMessage] = useState("")
  const [uploadingFiles, setUploadingFiles] = useState([])
  const [isUploading, setIsUploading] = useState(false)
  const fileInputRef = useRef(null)
  const { toast } = useToast()
  const role = useUserRole()
  const [isGenerating, setIsGenerating] = useState(false)
  const { files: templates, isLoading: isLoadingTemplates } = useFileManager(S3Folder.TEMPLATES)
  const [selectedTemplate, setSelectedTemplate] = useState(null)
  const messagesEndRef = useRef(null)
  const chatContainerRef = useRef(null)
  const [shouldAutoScroll, setShouldAutoScroll] = useState(true)
  const [isManualScrolling, setIsManualScrolling] = useState(false)
  const scrollTimeoutRef = useRef(null)

  const handleSubmit = async (e) => {
    if (e?.preventDefault) {
      e.preventDefault()
    }

    if (!inputMessage.trim() || isLoading || isUploading) return

    try {
      const userMessage = {
        role: "user",
        content: inputMessage,
        attachments: uploadingFiles.map(({ s3FilePath }) => s3FilePath),
      }

      onSendMessage(userMessage)
      setInputMessage("")
      setUploadingFiles([])
    } catch (error) {
      return
    }
  }

  const handleGenerateContract = async () => {
    setIsGenerating(true)
    try {
      let document_url

      if (role === USER_ROLES.DEMO_USER) {
        const waitTime = 8000 // milliseconds
        await new Promise((resolve) => setTimeout(resolve, waitTime))
        document_url = `${S3Folder.DOCUMENTS}/${searchParams.get("template")}`
      } else {
        const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/document/generate`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            template_url: `${S3Folder.TEMPLATES}/${searchParams.get("template")}`,
            messages,
          }),
        })

        if (!response.ok) {
          throw new Error("Failed to generate document")
        }

        document_url = (await response.json()).document_url
      }

      router.push(`/editor?documentUrl=${document_url}`)
    } catch (error) {
      console.error("Error generating document:", error)
      toast({
        title: "Error",
        description: "Failed to generate document. Please try again.",
        variant: "destructive",
      })
    } finally {
      setIsGenerating(false)
    }
  }

  const handleFileSelect = async (e) => {
    const { validFiles, hasInvalidFiles } = validateFiles(e.target.files)

    if (hasInvalidFiles) {
      toast({
        title: "Invalid file type",
        description: "Only .doc, .docx, .txt, and .md files are allowed.",
        variant: "destructive",
      })
    }

    if (!validFiles.length) return

    setIsUploading(true)

    try {
      // Update UI state for file upload progress
      setUploadingFiles(
        validFiles.map((file) => ({
          file,
          progress: 0,
          status: "pending",
        })),
      )

      // Upload files to S3
      const fileUploads = validFiles.map((file) => {
        const s3FilePath = `${S3Folder.CHAT_UPLOADS}/${file.name}`
        return new File([file], s3FilePath, { type: file.type })
      })

      const uploadedS3FilePaths = await uploadFilesToS3(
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

      // Store the S3 file paths
      setUploadingFiles((current) =>
        current.map((f, i) => ({
          ...f,
          s3FilePath: uploadedS3FilePaths[i],
        })),
      )
    } catch (error) {
      console.error("Error processing files:", error)
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to process files",
      })
    } finally {
      setIsUploading(false)
    }
  }

  const removeFile = (index) => {
    setUploadingFiles((current) => current.filter((_, i) => i !== index))
  }

  const handleSearchKnowledge = () => {
    const userMessage = {
      role: "user",
      content: "I want to search the knowledge base for 4 relevant documents.",
    }
    onSendMessage(userMessage)
  }

  const handleApplyTemplate = (template) => {
    setSelectedTemplate(template)
    const userMessage = {
      role: "user",
      content: `I want to create a document using the [TEMPLATE_PATH]${template.path}[/TEMPLATE_PATH] template.`,
      template_url: template.path,
    }
    onSendMessage(userMessage)

    // Update URL with template parameter
    router.push(`/chat?template=${template.name}`)
  }

  /* START - Scrolling behaviour */
  const isAtBottom = () => {
    const container = chatContainerRef.current
    if (!container) return true

    const threshold = 100 // pixels from bottom to consider "at bottom"
    return container.scrollHeight - container.scrollTop - container.clientHeight < threshold
  }

  const scrollToBottom = () => {
    if (shouldAutoScroll && !isManualScrolling) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
    }
  }

  // Handle scroll events to determine if we should auto-scroll
  const handleScroll = () => {
    // Clear any existing timeout
    if (scrollTimeoutRef.current) {
      clearTimeout(scrollTimeoutRef.current)
    }

    setIsManualScrolling(true)
    setShouldAutoScroll(isAtBottom())

    // Reset manual scrolling flag after a short delay
    scrollTimeoutRef.current = setTimeout(() => {
      setIsManualScrolling(false)
    }, 150) // Adjust this delay as needed
  }

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (scrollTimeoutRef.current) {
        clearTimeout(scrollTimeoutRef.current)
      }
    }
  }, [])

  // Scroll on new messages or when streaming
  useEffect(() => {
    scrollToBottom()
  }, [messages])
  /* END - Scrolling behaviour */

  return (
    <>
      {isGenerating && (
        <div className="fixed inset-0 bg-background/80 backdrop-blur-sm z-50 flex items-center justify-center">
          <div className="flex flex-col items-center gap-2">
            <Spinner className="h-8 w-8" />
            <p className="text-sm text-muted-foreground">Generating document...</p>
          </div>
        </div>
      )}

      <div className={cn("flex flex-col h-full", containerClassName)}>
        <div className="flex-1 space-y-4 pt-4 overflow-y-auto" ref={chatContainerRef} onScroll={handleScroll}>
          {messages
            .filter((message) => message.role !== "tool")
            .map((message, index) => (
              <ChatMessage key={message.id || `message-${index}`} message={message} messages={messages} />
            ))}
          <div ref={messagesEndRef} /> {/* Scroll anchor */}
        </div>

        <div className="sticky bottom-0 mt-2 w-full bg-background">
          <div className="w-full bg-white rounded-tl-2xl rounded-tr-2xl shadow-[0px_4px_24px_-1px_rgba(0,0,0,0.10),inset_8px_8px_44px_0px_rgba(255,255,255,0.15),inset_20px_24px_64px_0px_rgba(182,199,213,0.20)] backdrop-blur">
            <div className="flex flex-col w-full">
              {uploadingFiles.length > 0 && (
                <div className="w-full flex flex-wrap gap-2 p-6 pb-0">
                  {uploadingFiles.map((file, index) => (
                    <div key={index} className="flex items-center justify-between w-[280px] bg-gray-100 rounded-lg p-3">
                      <div className="flex items-center gap-2 flex-1 min-w-0">
                        <Image src="/attached-file.svg" alt="Document" width={24} height={24} />
                        <span className="text-sm text-gray-700 truncate">{file.file.name}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        {file.status !== "completed" && <span className="text-xs text-gray-500">{file.progress}%</span>}
                        <button className="ml-2 text-gray-400 hover:text-gray-600" onClick={() => removeFile(index)}>
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="h-40 flex flex-col items-center justify-center gap-6 px-6">
                <SearchBar
                  message={inputMessage}
                  placeholder="Message Tyce"
                  setMessage={setInputMessage}
                  onSubmit={handleSubmit}
                  isUploading={isUploading}
                  fileInputRef={fileInputRef}
                  onFileChange={handleFileSelect}
                />

                <div className="flex gap-4">
                  {selectedTemplateUrl}
                  <Button
                    variant="default"
                    size="sm"
                    className="bg-white text-black font-semibold hover:bg-white"
                    onClick={handleSearchKnowledge}>
                    <Image
                      src="/knowledge-base-blue.svg"
                      alt="Search knowledge"
                      width={16}
                      height={16}
                      className="mr-2"
                    />
                    Search knowledge
                  </Button>

                  <TemplatesDialogButton
                    templates={templates}
                    isLoading={isLoadingTemplates}
                    onApplyTemplate={handleApplyTemplate}
                  />

                  <Button
                    variant="default"
                    size="sm"
                    className="bg-white text-black font-semibold hover:bg-white"
                    onClick={handleGenerateContract}
                    disabled={!selectedTemplate || isGenerating}>
                    <Image src="/ai.svg" alt="Generate document" width={16} height={16} className="mr-2" />
                    Generate document
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}

export default withSuspense(ChatSection)
