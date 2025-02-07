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
import ProjectCard from "./ProjectCard"

export function ChatMessage({ message, messages }) {
  const renderUserMessage = (message) => (
    <div className="flex items-start gap-4 w-full p-4 bg-white rounded-2xl shadow-[inset_8px_8px_44px_0px_rgba(255,255,255,0.15)] shadow-[inset_20px_24px_64px_0px_rgba(182,199,213,0.20)] border-2 border-white backdrop-blur">
      <Image
        src="/profile-photo.jpeg"
        alt="User avatar"
        width={32}
        height={32}
        className="rounded-full flex-shrink-0"
      />
      <div className="flex-1">
        <div className="text-neutral-700 text-base font-medium">{message.content}</div>

        {message.attachments?.length > 0 && (
          <>
            <div className="w-full mt-4 h-px bg-gray-200" />
            <div className="mt-4 space-y-2">
              {message.attachments.map((fileUrl, index) => (
                <div key={index} className="flex items-center gap-2 bg-gray-100 rounded-lg p-3">
                  <Image src="/attached-file.svg" alt="Document" width={24} height={24} />
                  <span className="text-sm text-gray-700">{fileUrl.split("/").pop()}</span>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  )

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

  const renderAssistantMessage = (message) => (
    <div className="flex items-start gap-4 w-full p-4">
      <Image
        src="/tyce-logo.svg"
        alt="Assistant avatar"
        width={32}
        height={32}
        className="rounded-full flex-shrink-0"
      />
      <div className="flex-1">
        {message.tool_calls ? renderToolCallAndResponseMessage(message) : renderAssistantContent(message.content)}
      </div>
    </div>
  )

  const messageRenderers = {
    user: renderUserMessage,
    assistant: renderAssistantMessage,
  }

  return messageRenderers[message.role]?.(message) || null
}
