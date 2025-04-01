import { useState } from "react"
import Image from "next/image"
import { useChatStore } from "@/hooks/use-chat-store"
import { useEditorStore } from "@/hooks/use-editor-store"
import { useToast } from "@/hooks/use-toast"
import { BookOpenCheckIcon } from "lucide-react"
import ReactMarkdown from "react-markdown"

import { apiClient } from "@/lib/http"

export default function Message({ role, index, ...props }) {
  if (role === "user") {
    return <UserMessage {...props} />
  }
  if (role === "assistant") {
    return <AssistantMessage index={index} {...props} />
  }
  if (role === "tool") {
    return <ToolMessage {...props} />
  }
  throw new Error(`Unsupported message role: ${role}`)
}

function ToolMessage({ name, content }) {
  if (name === "edit") {
    return
  } else {
    return (
      <div className="flex items-center gap-4 w-full p-4 bg-white rounded-2xl shadow-[0px_4px_24px_-1px_rgba(0,0,0,0.10),inset_8px_8px_44px_0px_rgba(255,255,255,0.15),inset_20px_24px_64px_0px_rgba(182,199,213,0.20)] border-2 border-white backdrop-blur">
        <div className="capitalize">
          <BookOpenCheckIcon />
        </div>
        <div className="flex flex-col">
          <h1 className="text-lg font-bold">{name}</h1>
          <div className="mt-2">
            <ReactMarkdown>{content}</ReactMarkdown>
          </div>
        </div>
      </div>
    )
  }
}

function EditToolCall({ args, index }) {
  const functionArguments = typeof args === "string" ? JSON.parse(args) : args
  const [isApplying, setIsApplying] = useState(false)
  const currentFlatContent = useEditorStore((state) => state.flatContent)
  const addEditOperation = useEditorStore((state) => state.addEditOperation)
  const messages = useChatStore((state) => state.messages)
  const { toast } = useToast()

  const handleApply = async () => {
    try {
      setIsApplying(true)

      const previousUserMessage = messages[index - 1]
      if (!previousUserMessage?.edit_file_flat_structure) {
        throw new Error("Could not find previous document state")
      }

      if (!currentFlatContent) {
        throw new Error("No current document state available")
      }

      const response = await apiClient.post("/chat/regenerate-edit", {
        edit_operation: functionArguments,
        previous_document_flat_structure: previousUserMessage.edit_file_flat_structure,
        current_document_flat_structure: currentFlatContent,
      })

      // Add the edit operation to the queue to be executed in the Editor
      addEditOperation(response.data)
    } catch (error) {
      console.error("Failed to apply edit:", error)
      toast({
        title: "Error applying edit",
        description: error.message,
        variant: "destructive",
      })
    } finally {
      setIsApplying(false)
    }
  }

  return (
    <div className="border border-gray-300 rounded-md p-4 my-2 bg-white relative">
      <div>
        {functionArguments.range.from}-{functionArguments.range.to}
      </div>
      <button
        onClick={handleApply}
        disabled={isApplying || !currentFlatContent}
        className="absolute top-2 right-2 px-3 py-1 bg-blue-500 text-white rounded-md hover:bg-blue-600 disabled:bg-gray-400 disabled:cursor-not-allowed">
        {isApplying ? "Applying..." : "Apply"}
      </button>

      <div
        dangerouslySetInnerHTML={{ __html: functionArguments.delete_operation.content }}
        className="mt-6 bg-red-200"
      />
      <div dangerouslySetInnerHTML={{ __html: functionArguments.insert_operation.content }} className="bg-green-200" />
    </div>
  )
}

function AssistantMessage({ content, tool_calls, index }) {
  return (
    <div className="flex items-center gap-4 w-full p-4 bg-white rounded-2xl shadow-[0px_4px_24px_-1px_rgba(0,0,0,0.10),inset_8px_8px_44px_0px_rgba(255,255,255,0.15),inset_20px_24px_64px_0px_rgba(182,199,213,0.20)] border-2 border-white backdrop-blur">
      <Image
        src="/tyce-logo.svg"
        alt="Assistant avatar"
        width={28}
        height={28}
        className="rounded-full flex-shrink-0"
      />
      <div className="flex flex-col gap-2 w-full">
        {tool_calls?.length > 0 && (
          <div>
            {tool_calls.map((tool_call) =>
              tool_call.function.name === "edit" ? (
                <EditToolCall key={tool_call.id} args={tool_call.function.arguments} index={index} />
              ) : (
                <div key={tool_call.id} className="flex gap-2">
                  <span className="capitalize font-bold">{tool_call.function.name}:</span>
                  <span>{tool_call.function.arguments}</span>
                </div>
              ),
            )}
          </div>
        )}
        <div>{content}</div>
      </div>
    </div>
  )
}

function UserMessage({ content }) {
  return (
    <div className="flex items-center gap-4 w-full p-4 bg-white rounded-2xl shadow-[0px_4px_24px_-1px_rgba(0,0,0,0.10),inset_8px_8px_44px_0px_rgba(255,255,255,0.15),inset_20px_24px_64px_0px_rgba(182,199,213,0.20)] border-2 border-white backdrop-blur">
      <Image
        src="/profile-photo.jpeg"
        alt="User avatar"
        width={32}
        height={32}
        className="rounded-full flex-shrink-0"
      />
      <div>{content}</div>
    </div>
  )
}
