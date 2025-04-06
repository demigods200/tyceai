"use client"

import { useState } from "react"
import Image from "next/image"
import { useEditorStore } from "@/hooks/use-editor-store"

import HtmlRenderer from "@/components/chat/HtmlRenderer"
import ChatMarkdown from "./ChatMarkdown"
import ToolMessage from "./tools"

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
        <div className="mt-6 p-2 bg-red-100 border border-red-200 rounded overflow-hidden">
          <HtmlRenderer htmlContent={functionArguments.delete_operation.content} />
        </div>
      )}
      {functionArguments.insert_operation?.content && (
        <div className="mt-2 p-2 bg-green-100 border border-green-200 rounded  overflow-hidden">
          <HtmlRenderer htmlContent={functionArguments.insert_operation.content} />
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
        <ChatMarkdown>{content}</ChatMarkdown>
      </div>
    </div>
  )
}

function UserMessage({ content, attachments: attachmentFiles }) {
  return (
    <div className="flex items-center gap-4 w-full p-4 bg-white rounded-2xl shadow-[0px_4px_24px_-1px_rgba(0,0,0,0.10),inset_8px_8px_44px_0px_rgba(255,255,255,0.15),inset_20px_24px_64px_0px_rgba(182,199,213,0.20)] border-2 border-white backdrop-blur">
      <Image
        src="/profile-photo.jpeg"
        alt="User avatar"
        width={32}
        height={32}
        className="rounded-full flex-shrink-0"
      />
      <div className="flex flex-col">
        <div>{content}</div>
        {attachmentFiles.length > 0 && (
          <div className="w-full flex flex-wrap gap-2 pt-4">
            {attachmentFiles.map((file, index) => (
              <div key={index} className="flex items-center justify-between w-[280px] bg-gray-100 rounded-lg p-3">
                <div className="flex items-center gap-2 flex-1 min-w-0">
                  <Image src="/attached-file.svg" alt="Document" width={24} height={24} />
                  <span className="text-sm text-gray-700 truncate">{file.split("/").at(-1)}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
