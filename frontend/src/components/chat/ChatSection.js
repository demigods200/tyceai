"use client"

import { useEffect, useRef, useState } from "react"
import Image from "next/image"
import { useRouter, useSearchParams } from "next/navigation"
import Message from "@/app/(protected)/chat-editor/Message"
import { useChatStore } from "@/hooks/use-chat-store"
import { useEditorStore } from "@/hooks/use-editor-store"
import { useToast } from "@/hooks/use-toast"
import { USER_ROLES, useUserRole } from "@/hooks/use-user-role"
import { S3Folder, uploadFileToS3 } from "@/services/s3Service"
import { Loader2, X } from "lucide-react"

import SearchBar from "@/components/shared/SearchBar"
import { withSuspense } from "@/components/shared/withSuspense"
import { Spinner } from "@/components/ui/spinner"
import { validateFiles } from "@/lib/fileUtils"
import apiClient from "@/lib/ky"
import { cn } from "@/lib/utils"

function ChatSection({ chatId, onSendMessage, containerClassName = "" }) {
  const router = useRouter()
  const { messages, setMessages, isLoading, error } = useChatStore()
  const searchParams = useSearchParams()
  const { toast } = useToast()
  const role = useUserRole()
  const messagesEndRef = useRef(null)
  const chatContainerRef = useRef(null)
  const scrollTimeoutRef = useRef(null)
  const editorJSONContent = useEditorStore((state) => state.JSONContent)
  const editorFilepath = useEditorStore((state) => state.filepath)
  const editorFlatContent = useEditorStore((state) => state.flatContent)

  const [inputMessage, setInputMessage] = useState("")
  const [attachmentFiles, setAttachmentFiles] = useState([])
  const [editFilename, setEditFilename] = useState(null)
  const [isUploading, setIsUploading] = useState(false)
  const [isGenerating, setIsGenerating] = useState(false)
  const [shouldAutoScroll, setShouldAutoScroll] = useState(true)
  const [isManualScrolling, setIsManualScrolling] = useState(false)

  // Track initialization due to React's double invocation in development mode
  // which will change zustand's state twice if initialization not checked
  const initializedRef = useRef(false)

  useEffect(() => {
    let mounted = true
    setMessages([])

    if (initializedRef.current) return
    initializedRef.current = true

    const initializeChat = async () => {
      try {
        if (mounted) {
          const chatMessages = await apiClient.get(`chat/${chatId}`).json()
          if (chatMessages.length) {
            setMessages(chatMessages)
          }

          const message = sessionStorage.getItem("initialMessage")
          if (message) {
            const initialMessage = {
              role: "user",
              content: message,
              attachments: [],
              attachments_md: [],
            }
            await onSendMessage(initialMessage)
            sessionStorage.removeItem("initialMessage")
          }
        }
      } catch (error) {
        console.error("Error in chat initialization:", error)
      }
    }

    initializeChat()

    return () => {
      mounted = false
    }
  }, [chatId])

  const uploadEditorContent = async (filename, jsonContent, flatContent) => {
    // Create JSON file from editor content
    const editorContent = JSON.stringify(jsonContent)
    const fileBlob = new Blob([editorContent], { type: "application/json" })
    const fileObject = new File([fileBlob], filename, { type: "application/json" })

    const copiedFilepath = await uploadFileToS3(fileObject, S3Folder.CHAT_UPLOADS_ORIGINAL)

    // Convert to markdown
    const formData = new FormData()
    formData.append("file", fileObject)
    const convertResponse = await apiClient.post(`document/convert-to-markdown`, formData)
    if (convertResponse.status !== 200) {
      throw new Error(`Failed to convert file to markdown: ${convertResponse.statusText}`)
    }
    const content = await convertResponse.data

    // Upload markdown version
    const filename_md = filename.replace(".tyce", ".md")
    const filepath_md = `${S3Folder.CHAT_UPLOADS_MARKDOWN}/${filename_md}`
    const mdBlob = new Blob([content], { type: "text/markdown" })
    const mdFile = new File([mdBlob], filename_md, { type: "text/markdown" })
    await uploadFileToS3(mdFile, S3Folder.CHAT_UPLOADS_MARKDOWN)

    return {
      edit_file: copiedFilepath,
      edit_file_md: filepath_md,
      edit_file_flat_structure: flatContent,
    }
  }

  const handleSubmit = async (e) => {
    if (e?.preventDefault) {
      e.preventDefault()
    }

    if (!inputMessage.trim() || isLoading || isUploading) return

    try {
      const userMessage = {
        role: "user",
        content: inputMessage,
        attachments: attachmentFiles.map(({ filepath }) => filepath),
        attachments_md: attachmentFiles.map(({ filepath_md }) => filepath_md),
      }

      // upload latest versions of editor's content to S3 only when user message sends a message
      if (editFilename) {
        const editorFileData = await uploadEditorContent(editFilename, editorJSONContent, editorFlatContent)
        Object.assign(userMessage, editorFileData)
      }

      onSendMessage(userMessage)
      setInputMessage("")
      setAttachmentFiles([])
      setEditFilename(null)
    } catch (error) {
      console.error("Error in handleSubmit:", error)
      return
    }
  }

  const handleGenerateContract = async () => {
    // TODO: PROPER IMPLEMENTATION! DIDN'T CHECK
    setIsGenerating(true)
    try {
      let document_url

      if (role === USER_ROLES.DEMO_USER) {
        const waitTime = 8000 // milliseconds
        await new Promise((resolve) => setTimeout(resolve, waitTime))
        document_url = `${S3Folder.DOCUMENTS}/Citibank SOW.json`
      } else {
        const response = await apiClient.post(`document/generate`, {
          json: {
            template_url: `${S3Folder.TEMPLATES}/${searchParams.get("template")}`,
            messages,
          },
        })

        if (response.status !== 200) {
          throw new Error("Failed to generate document")
        }

        document_url = response.data.document_url
      }

      router.push(`/chat-editor?documentUrl=${document_url}`)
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

  const handleEditFileAttachment = async () => {
    if (!editorJSONContent || !editorFilepath) {
      toast({
        title: "Error",
        description: "No document is currently open in the editor.",
        variant: "destructive",
      })
      return
    }
    setEditFilename(editorFilepath.split("/").pop())
  }

  const handleKnowledgeBaseAttachment = async (file) => {
    // Add the file to attachmentFiles with "loading" status
    const fileIndex = attachmentFiles.length
    setAttachmentFiles((currentFiles) => [
      ...currentFiles,
      { name: file.name, filepath: file.path, status: "uploading" },
    ])

    try {
      // Step 1. Download the file from S3
      const response = await apiClient.get(`/s3/get-download-url?key=${encodeURIComponent(file.path)}`)
      if (response.status !== 200) {
        throw new Error(`Failed to get download URL: ${response.statusText}`)
      }

      const downloadUrl = response.data.url
      if (!downloadUrl) {
        throw new Error(`Failed to get download URL for file: ${file.name}`)
      }
      // Fetch the file content using the presigned URL
      const fileResponse = await fetch(downloadUrl)
      if (!fileResponse.ok) {
        throw new Error(`Failed to download file: ${fileResponse.statusText}`)
      }

      const fileBlob = await fileResponse.blob()
      const fileObject = new File([fileBlob], file.name, {
        type: fileBlob.type || "application/octet-stream",
      })
      const formData = new FormData()
      formData.append("file", fileObject)

      // Step 2.Convert file to markdown
      const convertResponse = await apiClient.post(`document/convert-to-markdown`, { body: formData })
      if (convertResponse.status !== 200) {
        throw new Error(`Failed to convert file to markdown: ${convertResponse.statusText}`)
      }
      const content = await convertResponse.data

      const filename_md = file.name.replace(/\.[^.]+$/, ".md")
      const filepath_md = `${S3Folder.CHAT_UPLOADS_MARKDOWN}/${filename_md}`
      const mdBlob = new Blob([content], { type: "text/markdown" })
      const mdFile = new File([mdBlob], filename_md, { type: "text/markdown" })
      await uploadFileToS3(mdFile, S3Folder.CHAT_UPLOADS_MARKDOWN)

      setAttachmentFiles((currentFiles) => {
        const newFiles = [...currentFiles]
        newFiles[fileIndex] = {
          name: file.name,
          filepath: file.path,
          filepath_md: filepath_md,
          status: "completed",
        }
        return newFiles
      })
    } catch (error) {
      console.error(`Error processing knowledge base file ${file.name}:`, error)

      // Remove the file from attachmentFiles
      setAttachmentFiles((currentFiles) => {
        const newFiles = [...currentFiles]
        if (newFiles[fileIndex]) {
          newFiles.splice(fileIndex, 1)
        }
        return newFiles
      })

      toast({
        title: "Error",
        description: `Failed to process file: ${file.name}`,
        variant: "destructive",
      })
    }
  }

  const handleLocalAttachment = async (e) => {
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
      // Add files to attachment state first with "uploading" status
      setAttachmentFiles((currentFiles) => [
        ...currentFiles,
        ...validFiles.map((file) => ({
          name: file.name,
          status: "uploading",
        })),
      ])

      for (let i = 0; i < validFiles.length; i++) {
        const file = validFiles[i]
        const fileIndex = attachmentFiles.length + i

        try {
          // Step 1: Upload file to S3
          const filepath = await uploadFileToS3(file, S3Folder.CHAT_UPLOADS_ORIGINAL)

          // Step 2: Convert file to markdown
          const formData = new FormData()
          formData.append("file", file)

          const response = await apiClient.post(`document/convert-to-markdown`, { body: formData })
          if (response.status !== 200) {
            throw new Error(`Failed to convert file to markdown: ${response.statusText}`)
          }
          const content = await response.data

          const filename_md = file.name.replace(/\.[^.]+$/, ".md")
          const filepath_md = `${S3Folder.CHAT_UPLOADS_MARKDOWN}/${filename_md}`
          const mdBlob = new Blob([content], { type: "text/markdown" })
          const mdFile = new File([mdBlob], filename_md, { type: "text/markdown" })
          await uploadFileToS3(mdFile, S3Folder.CHAT_UPLOADS_MARKDOWN)

          // Update this specific file's status to completed and add the content
          setAttachmentFiles((currentFiles) => {
            const newFiles = [...currentFiles]
            newFiles[fileIndex] = {
              name: file.name,
              filepath: filepath,
              filepath_md: filepath_md,
              status: "completed",
            }
            return newFiles
          })
        } catch (error) {
          console.error(`Error processing file ${file.name}:`, error)

          // Remove the failed file from attachmentFiles
          setAttachmentFiles((currentFiles) => currentFiles.filter((_, index) => index !== fileIndex))

          toast({
            title: "Error",
            description: `Failed to process ${file.name}. Please try again.`,
            variant: "destructive",
          })
        }
      }
    } catch (error) {
      console.error("Error processing attachments:", error)
    } finally {
      setIsUploading(false)
    }
  }

  const removeFile = (index) => {
    setAttachmentFiles((current) => current.filter((_, i) => i !== index))
  }

  const handleSearchKnowledge = () => {
    const userMessage = {
      role: "user",
      content: "I want to search the knowledge base for 4 relevant documents.",
    }
    onSendMessage(userMessage)
  }

  /**
   * @param {File[]} files
   */
  async function setFiles(files) {
    setAttachmentFiles((old) =>
      old.concat(files.map((file) => ({ name: file.name, filepath: "", filepath_md: "", status: "uploading" }))),
    )
    for (const file of files) {
      const formData = new FormData()
      formData.set("file", file)
      const response = await apiClient.post(`chat/${chatId}/upload`, { body: formData }).json()
      setAttachmentFiles((old) =>
        old.map((oldFile) =>
          oldFile.name == response.file_name
            ? {
              name: response.file_name,
              filepath: response.original_url,
              filepath_md: response.markdown_url,
              status: "completed",
            }
            : oldFile,
        ),
      )
    }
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
            <Spinner className="h-12 w-12" />
            <p className="text-lg text-muted-foreground">Generating document...</p>
          </div>
        </div>
      )}

      <div className={cn("max-w-4xl mx-auto flex flex-col h-full px-6", containerClassName)}>
        <div className="flex-1 space-y-6 pt-8 overflow-y-auto" ref={chatContainerRef} onScroll={handleScroll}>
          {/*messages.map((message, index) => (
            <ChatMessage key={message.id || `message-${index}`} message={message} messages={messages} />
          ))*/}
          {messages.map((message, index) => (
            <Message key={message.id || `message-${index}`} {...message} />
          ))}
          <div ref={messagesEndRef} /> {/* Scroll anchor */}
        </div>

        <div className="sticky bottom-0 mt-2 w-full bg-background">
          <div className="w-full bg-white rounded-tl-2xl rounded-tr-2xl shadow-[0px_4px_24px_-1px_rgba(0,0,0,0.10),inset_8px_8px_44px_0px_rgba(255,255,255,0.15),inset_20px_24px_64px_0px_rgba(182,199,213,0.20)] backdrop-blur">
            <div className="flex flex-col w-full">
              {attachmentFiles.length > 0 && (
                <div className="w-full flex flex-wrap gap-2 p-6 pb-0">
                  {attachmentFiles.map((file, index) => (
                    <div key={index} className="flex items-center justify-between w-[280px] bg-gray-100 rounded-lg p-3">
                      <div className="flex items-center gap-2 flex-1 min-w-0">
                        <Image src="/attached-file.svg" alt="Document" width={24} height={24} />
                        <span className="text-sm text-gray-700 truncate">{file.name}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        {file.status === "uploading" && <Loader2 className="h-4 w-4 animate-spin text-gray-700" />}
                        <button className="ml-2 text-gray-400 hover:text-gray-600" onClick={() => removeFile(index)}>
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {editFilename && (
                <div className="w-full flex flex-wrap gap-2 p-6 pb-0">
                  <div className="flex items-center justify-between w-[280px] bg-blue-100 rounded-lg p-3">
                    <div className="flex items-center gap-2 flex-1 min-w-0">
                      <Image src="/attached-file.svg" alt="Edit Document" width={24} height={24} />
                      <span className="text-sm text-blue-700 truncate">{editFilename} (Edit)</span>
                    </div>
                    <button className="ml-2 text-blue-400 hover:text-blue-600" onClick={() => setEditFilename(null)}>
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              )}

              <div className="h-auto px-6 py-6">
                <SearchBar
                  message={inputMessage}
                  placeholder="Message Tyce"
                  setMessage={setInputMessage}
                  onSubmit={handleSubmit}
                  isUploading={isUploading}
                  setFiles={setFiles}
                  onSearchKnowledge={handleSearchKnowledge}
                  onGenerateDocument={handleGenerateContract}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}

export default withSuspense(ChatSection)
