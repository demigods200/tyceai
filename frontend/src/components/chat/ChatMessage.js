import Image from "next/image"
import { X } from "lucide-react"
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import ProjectCard from "./ProjectCard"

export function ChatMessage({ message, messages }) {
  const renderUserMessage = (message) => {
    // Function to extract and format template content
    const formatMessageContentWithTemplateName = (content) => {
      const templateMatch = content.match(/\[TEMPLATE_PATH\](.*?)\[\/TEMPLATE_PATH\]/)
      if (templateMatch) {
        const templatePath = templateMatch[1]
        const templateName = templatePath
          .split("/")
          .pop()
          .replace(/\.[^/.]+$/, "")
        return content.replace(/\[TEMPLATE_PATH\].*?\[\/TEMPLATE_PATH\]/, `"${templateName}"`)
      }
      return content
    }

    return (
      <div className="flex items-start gap-4 w-full p-4 bg-white rounded-2xl shadow-[0px_4px_24px_-1px_rgba(0,0,0,0.10),inset_8px_8px_44px_0px_rgba(255,255,255,0.15),inset_20px_24px_64px_0px_rgba(182,199,213,0.20)] border-2 border-white backdrop-blur">
        <Image
          src="/profile-photo.jpeg"
          alt="User avatar"
          width={32}
          height={32}
          className="rounded-full flex-shrink-0"
        />
        <div className="flex-1">
          <div className="text-base">{formatMessageContentWithTemplateName(message.content)}</div>

          {message.template_url && (
            <>
              <div className="w-full mt-4 h-px bg-gray-200" />
              <div className="mt-4 flex flex-wrap gap-2">
                <div className="flex items-center justify-between w-[280px] bg-gray-100 rounded-lg p-3">
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    <Image src="/templates.svg" alt="Template" width={24} height={24} />
                    <span className="text-sm text-gray-700 truncate">
                      {message.template_url
                        .split("/")
                        .pop()
                        .replace(/\.[^/.]+$/, "")}
                    </span>
                  </div>
                </div>
              </div>
            </>
          )}

          {message.attachments?.length > 0 && (
            <>
              <div className="w-full mt-4 h-px bg-gray-200" />
              <div className="mt-4 flex flex-wrap gap-2">
                {message.attachments.map((fileUrl, index) => (
                  <div key={index} className="flex items-center justify-between w-[280px] bg-gray-100 rounded-lg p-3">
                    <div className="flex items-center gap-2 flex-1 min-w-0">
                      <Image src="/attached-file.svg" alt="Document" width={24} height={24} />
                      <span className="text-sm text-gray-700 truncate">{fileUrl.split("/").pop()}</span>
                    </div>
                    <button className="ml-2 text-gray-400 hover:text-gray-600" onClick={(e) => e.preventDefault()}>
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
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

    if (functionName === "generate_questions_to_fill_missing_information") {
      content = "Generating questions..."

      if (toolResponse) {
        try {
          const questionsData = JSON.parse(toolResponse.content)
          content = (
            <Dialog>
              <DialogTrigger asChild>
                <strong className="cursor-pointer text-blue-500">
                  Found missing information required to generate the contract.
                </strong>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Missing Information</DialogTitle>
                  <DialogDescription>
                    Answering these questions is optional but will help generate the contract.
                  </DialogDescription>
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
              <div className="bg-white rounded-2xl shadow-[0px_4px_24px_-1px_rgba(0,0,0,0.10),inset_8px_8px_44px_0px_rgba(255,255,255,0.15),inset_20px_24px_64px_0px_rgba(182,199,213,0.20)] border-2 border-white backdrop-blur p-6">
                <div className="flex items-center gap-2 mb-4">
                  <Image src="/knowledge-base-blue.svg" alt="Knowledge Base" width={20} height={20} />
                  <h3 className="text-sm font-semibold">Search Knowledge Prompt</h3>
                </div>
                <div className="space-y-4">
                  <div className="space-y-1">
                    <p className="text-sm text-gray-500">Search Prompt</p>
                    <Textarea
                      value={toolCallArgs.query_text}
                      className="w-full h-fit-content text-sm p-2 border rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                      onChange={(e) => e.preventDefault()}
                      readOnly
                    />
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm text-gray-500">Number of documents:</p>
                    <input
                      type="number"
                      value={toolCallArgs.n_documents}
                      className="w-full text-sm p-2 border rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                      onChange={(e) => e.preventDefault()}
                      readOnly
                    />
                  </div>
                </div>
              </div>

              <p className="text-sm font-semibold">
                Found {searchData.documents.length} relevant documents from Knowledge Base:
              </p>
              <div className="grid grid-cols-1 gap-5 auto-rows-fr"
                   style={{
                     gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))"
                   }}>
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
