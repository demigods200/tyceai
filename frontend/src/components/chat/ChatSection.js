"use client"

import { useEffect, useRef, useState } from "react"
import Image from "next/image"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useChatStore } from "@/hooks/use-chat-store"
import { useToast } from "@/hooks/use-toast"
import { USER_ROLES, useUserRole } from "@/hooks/use-user-role"
import { S3Folder, uploadFilesToS3 } from "@/services/uploadService"
import { Paperclip, Send, X } from "lucide-react"
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"

import { CheckFeatureFlag } from "@/components/demo/CheckFeatureFlag"
import { withSuspense } from "@/components/shared/withSuspense"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Progress } from "@/components/ui/progress"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { validateFiles } from "@/lib/fileUtils"
import { cn } from "@/lib/utils"
import ProjectCard from "./ProjectCard"

function ChatSection({ attachedFiles, onSendMessage, showQuickActions, containerClassName = "" }) {
  const { messages, isLoading, error } = useChatStore()
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [inputMessage, setInputMessage] = useState("")
  const textareaRef = useRef(null)
  const [uploadingFiles, setUploadingFiles] = useState([])
  const [isUploading, setIsUploading] = useState(false)
  const fileInputRef = useRef(null)
  const chatboxRef = useRef(null)
  const { toast } = useToast()
  const role = useUserRole()
  const [isGenerating, setIsGenerating] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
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

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      handleSubmit(e)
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

  const renderUserMessage = (message) => {
    return (
      <div>
        {message.content}
        {message.attachments?.length > 0 && (
          <div className="mt-4 space-y-2 bg-gray-200 rounded-lg p-2">
            {message.attachments.map((fileUrl, index) => {
              const fileName = fileUrl.split("/").pop()
              return (
                <div key={index} className="flex items-center space-x-2">
                  <Image src="/attachment.svg" alt="Document" width={16} height={16} className="my-2" />
                  <span className="text-sm text-gray-700">{fileName}</span>
                </div>
              )
            })}
          </div>
        )}
      </div>
    )
  }

  const renderAssistantContent = (content) => {
    return (
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          p: ({ children }) => <p className="my-0">{children}</p>,
          pre: ({ node, ...props }) => (
            <div className="overflow-auto p-2 bg-gray-200 dark:bg-gray-900 rounded-md">
              <pre {...props} />
            </div>
          ),
          code: ({ node, inline, ...props }) =>
            inline ? <code className="bg-gray-200 dark:bg-gray-900 px-1 rounded" {...props} /> : <code {...props} />,
        }}>
        {content}
      </ReactMarkdown>
    )
  }

  const renderToolCallAndResponseMessage = (message) => {
    const toolCall = message.tool_calls[0] // Assuming one tool call per message
    const functionName = toolCall.function.name

    const toolResponse = messages.find((msg) => msg.role === "tool" && msg.tool_call_id === toolCall.id)

    let content = null

    if (functionName === "generate_questions") {
      content = "Generating questions..."

      if (toolResponse) {
        try {
          const questionsData = JSON.parse(toolResponse.content)
          content = (
            <Dialog>
              <DialogTrigger asChild>
                <strong className="cursor-pointer text-blue-500">
                  Click to see questions to help generate the contract
                </strong>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Questions</DialogTitle>
                  <DialogDescription>Please answer these questions to help generate the contract</DialogDescription>
                </DialogHeader>
                <div className="space-y-4">
                  {questionsData.questions.map((q, index) => (
                    <div key={index} className="flex gap-2">
                      <span className="font-medium">{index + 1}.</span>
                      <span>{q.question}</span>
                    </div>
                  ))}
                </div>
              </DialogContent>
            </Dialog>
          )
        } catch (e) {
          console.error("Failed to parse toolResponse.content:", e)
          content = "Failed to load questions."
        }
      }
    } else if (functionName === "search_knowledge_base") {
      content = "Searching knowledge base..."

      const toolCallArgs = toolCall.function.arguments

      if (toolResponse) {
        try {
          const searchData = JSON.parse(toolResponse.content)
          content = (
            <div className="space-y-4">
              <Dialog>
                <DialogTrigger asChild>
                  <Button variant="link" className="p-0 cursor-pointer text-blue-500">
                    View Knowledge Base Search Parameters
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-2xl">
                  <DialogHeader>
                    <DialogTitle>Knowledge Base Search Parameters</DialogTitle>
                    <DialogDescription>
                      These are automatically generated parameters which are used to search the knowledge base
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-2">
                    <p className="text-sm font-bold">Search Query:</p>
                    <p className="text-sm whitespace-pre-wrap">{toolCallArgs.query_text}</p>
                    <p className="text-sm font-bold">Number of documents requested:</p>
                    <p className="text-sm">{toolCallArgs.n_documents}</p>
                  </div>
                </DialogContent>
              </Dialog>

              <p className="text-sm text-gray-500">
                Found {searchData.documents.length} relevant documents from Knowledge Base:
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-4 auto-rows-fr">
                {searchData.documents.map((doc) => (
                  <ProjectCard
                    key={doc.id}
                    projectName={doc.project_name}
                    title={doc.title}
                    clientName={doc.client_name}
                  />
                ))}
              </div>
            </div>
          )
        } catch (e) {
          console.error("Failed to parse search results:", e)
          content = "Failed to load search results."
        }
      }
    }

    return content
  }

  const renderMessage = (message) => {
    if (message.role === "user") {
      return renderUserMessage(message)
    } else if (message.role === "assistant") {
      if (message.tool_calls) {
        // also handles role="tool" message here!
        return renderToolCallAndResponseMessage(message)
      }
      // Regular assistant message
      return <div>{renderAssistantContent(message.content)}</div>
    } else if (message.role === "tool") {
      return null
    } else {
      return null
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

      <div className={cn("flex flex-col h-full py-4", containerClassName)}>
        <ScrollArea className="flex-1" ref={chatboxRef}>
          <div className="space-y-4 py-4">
            {messages
              .filter((message) => message.role !== "tool")
              .map((message, index) => (
                <div key={message.id || `message-${index}`} className="flex items-start gap-3">
                  <Image
                    src={message.role === "user" ? "/profile-photo.jpeg" : "/tyce-logo.svg"}
                    alt={`${message.role} avatar`}
                    width={32}
                    height={32}
                    className="rounded-full flex-shrink-0"
                  />
                  <div
                    className={cn(
                      "rounded-lg px-4 py-4",
                      "bg-gray-100 dark:bg-gray-800",
                      "break-words",
                      "inline-block max-w-full prose dark:prose-invert prose-sm",
                      {
                        "bg-green-100 dark:bg-green-800": message.role === "tool",
                      },
                    )}>
                    {renderMessage(message)}
                    {index === 0 && attachedFiles.length > 0 && (
                      <div className="mt-4 space-y-2 bg-gray-200 rounded-lg p-2">
                        {attachedFiles.map((file, fileIndex) => (
                          <div key={fileIndex} className="flex items-center space-x-2">
                            <Image src="/attachment.svg" alt="Document" width={16} height={16} className="my-2" />
                            <span className="text-sm text-gray-700">{file.name}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))}
          </div>
        </ScrollArea>

        <div className="w-full">
          {messages.length >= 14 && pathname === "/chat" ? (
            <div className="flex items-center justify-center my-4">
              <Button variant="default" size="sm" onClick={handleGenerateContract} disabled={isGenerating}>
                Generate Contract
              </Button>
            </div>
          ) : null}
          {uploadingFiles.length > 0 && (
            <div className="my-4 space-y-2">
              {uploadingFiles.map((file, index) => (
                <div key={index} className="flex items-center gap-2">
                  <div className="flex-1">
                    <div className="flex justify-between mb-1">
                      <span className="text-sm">{file.file.name}</span>
                      <button onClick={() => removeFile(index)} className="text-gray-500 hover:text-gray-700">
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    <Progress value={file.progress} className="h-2" />
                  </div>
                </div>
              ))}
            </div>
          )}
          <form onSubmit={handleSubmit} className="flex flex-col gap-4 w-full">
            <div className="flex items-end gap-2">
              <div className="relative flex-1">
                <Textarea
                  ref={textareaRef}
                  value={inputMessage}
                  onChange={(e) => setInputMessage(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Let me know how I can help you..."
                  className="pb-14 resize-none overflow-hidden"
                  rows={1}
                />
                <div className="absolute bottom-2 right-2 left-2 flex justify-between bg-background">
                  <input
                    type="file"
                    ref={fileInputRef}
                    className="hidden"
                    multiple
                    accept=".doc,.docx,.txt,.md"
                    onChange={handleFileSelect}
                  />
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploading}>
                    <Paperclip className="h-4 w-4" />
                  </Button>
                  <Button type="submit" size="icon" variant="ghost" disabled={isUploading}>
                    <Send className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>

            <CheckFeatureFlag eligibleRoles={[USER_ROLES.DEMO_USER]}>
              {showQuickActions && (
                <div className="flex gap-2">
                  {["RFP", "Pricing", "Marketing", "Contract"].map((action) => (
                    <Button
                      key={action}
                      variant="secondary"
                      className="flex-1"
                      onClick={() => setInputMessage((prev) => `${prev} [${action}] `)}>
                      {action}
                    </Button>
                  ))}
                </div>
              )}
            </CheckFeatureFlag>
          </form>
        </div>
      </div>
    </>
  )
}

export default withSuspense(ChatSection)
