"use client"

import { useState, useRef } from "react"
import { Send, Paperclip } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { ScrollArea } from "@/components/ui/scroll-area"
import { cn } from "@/lib/utils"
import Image from "next/image"
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"
import { useRouter, usePathname } from "next/navigation"

export default function ChatSection({
  messages,
  attachedFiles,
  isLoading,
  error,
  onSendMessage,
  showQuickActions,
  containerClassName = "",
}) {
  const router = useRouter()
  const pathname = usePathname()
  const [inputMessage, setInputMessage] = useState("")
  const textareaRef = useRef(null)

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!inputMessage.trim() || isLoading) return

    onSendMessage(inputMessage)
    setInputMessage("")
  }

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      handleSubmit(e)
    }
  }

  const handleGenerateContract = () => {
    router.push('/editor')
  }

  return (
    <div className={cn("flex flex-col", containerClassName)}>
      <ScrollArea className="flex-1 mb-4">
        <div className="space-y-4 pb-4">
          {messages.map((message, index) => (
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
                  "rounded-lg px-4 py-2",
                  "bg-gray-100 dark:bg-gray-800",
                  "break-all",
                  "inline-block max-w-full prose dark:prose-invert prose-sm",
                )}>
                {message.role === "assistant" ? (
                  <ReactMarkdown
                    remarkPlugins={[remarkGfm]}
                    components={{
                      p: ({ children }) => <p className="mb-0">{children}</p>,
                      pre: ({ node, ...props }) => (
                        <div className="overflow-auto my-2 p-2 bg-gray-200 dark:bg-gray-900 rounded-md">
                          <pre {...props} />
                        </div>
                      ),
                      code: ({ node, inline, ...props }) =>
                        inline ? (
                          <code className="bg-gray-200 dark:bg-gray-900 px-1 rounded" {...props} />
                        ) : (
                          <code {...props} />
                        ),
                    }}>
                    {message.content.trim()}
                  </ReactMarkdown>
                ) : (
                  message.content
                )}
                {index === 0 && attachedFiles.length > 0 && (
                  <div className="mt-4 space-y-2 bg-gray-200 rounded-lg p-2">
                    {attachedFiles.map((file, fileIndex) => (
                      <div key={fileIndex} className="flex items-center space-x-2">
                        <Image src="/document.svg" alt="Document" width={16} height={16} className="my-2" />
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

      <div className="pt-4 w-full">
        {messages.length >= 7 && pathname === '/chat' ? 
        <div className="flex items-center justify-center mb-4">
          <Button 
            variant="default" 
            size="sm"
            onClick={handleGenerateContract}
          >
            <span>Generate Contract</span>
          </Button>
        </div> : <div/>}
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
                <Button type="button" size="icon" variant="ghost">
                  <Paperclip className="h-4 w-4" />
                </Button>
                <Button type="submit" size="icon" variant="ghost">
                  <Send className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>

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
        </form>
      </div>
    </div>
  )
}
