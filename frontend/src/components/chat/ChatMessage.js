import Image from "next/image"
import { Edit } from "lucide-react"
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"

import { Textarea } from "@/components/ui/textarea"
import ProjectCard from "./ProjectCard"

export function ChatMessage({ message, messages }) {
  const renderUserContent = (message) => {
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
      <>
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

        {message.edit_file && (
          <>
            <div className="w-full mt-4 h-px bg-gray-200" />
            <div className="mt-4 flex flex-wrap gap-2">
              <div className="flex items-center justify-between w-[280px] bg-blue-100 rounded-lg p-3">
                <div className="flex items-center gap-2 flex-1 min-w-0">
                  {/* <Image src="/attached-file.svg" alt="Document" width={24} height={24} /> */}
                  <Edit className="h-5 w-5" />
                  <span className="text-sm text-gray-700 truncate">{message.edit_file.split("/").pop()}</span>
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
                </div>
              ))}
            </div>
          </>
        )}
      </>
    )
  }

  const renderToolCallContent = (message) => {
    const toolCall = message.tool_calls[0]
    const functionName = toolCall.function.name
    const toolResponse = messages?.find((msg) => msg.role === "tool" && msg.tool_call_id === toolCall.id)

    if (functionName === "search_knowledge_base") {
      const toolCallArgs = toolCall.function.arguments

      if (toolResponse) {
        try {
          const searchData = JSON.parse(toolResponse.content)
          return (
            <div className="bg-white rounded-2xl shadow-[0px_4px_24px_-1px_rgba(0,0,0,0.10),inset_8px_8px_44px_0px_rgba(255,255,255,0.15),inset_20px_24px_64px_0px_rgba(182,199,213,0.20)] border-2 border-white backdrop-blur p-6">
              <div className="flex items-center gap-2 mb-4">
                <Image src="/knowledge-base-blue.svg" alt="Knowledge Base" width={20} height={20} />
                <h3 className="font-semibold">Search Knowledge Prompt</h3>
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
          )
        } catch (e) {
          console.error("Failed to parse search results:", e)
          return <div>Failed to load search results.</div>
        }
      }
      return <div>Searching knowledge base...</div>
    }
    return null
  }

  const renderUserMessage = (message) => (
    <div className="flex items-start gap-4 w-full p-4 bg-white rounded-2xl shadow-[0px_4px_24px_-1px_rgba(0,0,0,0.10),inset_8px_8px_44px_0px_rgba(255,255,255,0.15),inset_20px_24px_64px_0px_rgba(182,199,213,0.20)] border-2 border-white backdrop-blur">
      <Image
        src="/profile-photo.jpeg"
        alt="User avatar"
        width={32}
        height={32}
        className="rounded-full flex-shrink-0"
      />
      <div className="flex-1">{message.tool_calls ? renderToolCallContent(message) : renderUserContent(message)}</div>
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

  const renderToolResponseMessage = (message) => {
    // const toolResponse = JSON.parse(message.content)
    const searchData = JSON.parse(message.content)
    return (
      <div className="space-y-4">
        <p>Found {searchData.documents.length} relevant documents from Knowledge Base:</p>
        <div
          className="grid grid-cols-1 gap-5 auto-rows-fr"
          style={{
            gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
          }}>
          {searchData.documents.map((doc) => (
            <ProjectCard key={doc.id} filePath={doc.file_path} title={doc.title} />
          ))}
        </div>
      </div>
    )
  }

  const renderAssistantMessage = (message) => (
    <div className="flex items-start gap-4 w-full p-4">
      <Image
        src="/tyce-logo.svg"
        alt="Assistant avatar"
        width={28}
        height={28}
        className="rounded-full flex-shrink-0"
      />
      <div className="flex-1">
        {message.role === "tool" ? renderToolResponseMessage(message) : renderAssistantContent(message.content)}
      </div>
    </div>
  )

  const getEffectiveRole = (message) => {
    if (message.role === "assistant" && message.tool_calls) return "user"
    if (message.role === "tool") return "assistant"
    return message.role
  }
  const effectiveRole = getEffectiveRole(message)

  const messageRenderers = {
    user: renderUserMessage,
    assistant: renderAssistantMessage,
  }

  return messageRenderers[effectiveRole]?.(message) || null
}
