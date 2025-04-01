import { useState } from "react"
import Image from "next/image"
import { useEditorStore } from "@/hooks/use-editor-store"
import { BookOpenCheckIcon } from "lucide-react"
import ReactMarkdown from "react-markdown"

export default function Message({ role, ...props }) {
  if (role === "user") {
    return <UserMessage {...props} />
  }
  if (role === "assistant") {
    return <AssistantMessage {...props} />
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

function EditToolCall({ args }) {
  const functionArguments = typeof args === "string" ? JSON.parse(args) : args
  const [isApplying, setIsApplying] = useState(false)
  const addEditOperation = useEditorStore((state) => state.addEditOperation)

  const handleApply = async () => {
    setIsApplying(true)
    try {
      const editOperation = {
        node_id: functionArguments.node_id,
        delete_operation: functionArguments.delete_operation,
        insert_operation: functionArguments.insert_operation,
      }

      addEditOperation(editOperation)
    } catch (error) {
      console.error("Failed to queue edit:", error)
      alert(`Error preparing edit: ${error.message}`)
    } finally {
      setIsApplying(false)
    }
  }

  return (
    <div className="border border-gray-300 rounded-md p-4 my-2 bg-white relative">
      <div className="text-sm text-gray-500 mb-2">Node ID: {functionArguments.node_id}</div>
      <button
        onClick={handleApply}
        disabled={isApplying || !functionArguments.node_id}
        className="absolute top-2 right-2 px-3 py-1 bg-blue-500 text-white rounded-md hover:bg-blue-600 disabled:bg-gray-400 disabled:cursor-not-allowed">
        {isApplying ? "Queued" : "Apply"}
      </button>

      {functionArguments.delete_operation?.content && (
        <div className="mt-6 p-2 bg-red-100 border border-red-200 rounded text-red-800 text-xs line-through overflow-hidden max-h-20">
          <span className="font-semibold">[Delete]</span>
          <div dangerouslySetInnerHTML={{ __html: functionArguments.delete_operation.content }} />
        </div>
      )}
      {functionArguments.insert_operation?.content && (
        <div className="mt-2 p-2 bg-green-100 border border-green-200 rounded text-green-800 text-xs overflow-hidden max-h-20">
          <span className="font-semibold">[Insert]</span>
          <div dangerouslySetInnerHTML={{ __html: functionArguments.insert_operation.content }} />
        </div>
      )}
    </div>
  )
}

function AssistantMessage({ content, tool_calls }) {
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
                <EditToolCall key={tool_call.id} args={tool_call.function.arguments} />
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
