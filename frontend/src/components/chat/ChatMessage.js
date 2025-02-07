import Image from "next/image"
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { cn } from "@/lib/utils"
import ProjectCard from "./ProjectCard"

export function ChatMessage({ message, messages, index, attachedFiles }) {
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

    const toolResponse = messages?.find((msg) => msg.role === "tool" && msg.tool_call_id === toolCall.id)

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
        return renderToolCallAndResponseMessage(message)
      }
      return <div>{renderAssistantContent(message.content)}</div>
    }
    return null
  }

  return (
    <div className="flex items-start gap-3">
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
        {index === 0 && attachedFiles?.length > 0 && (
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
  )
}
