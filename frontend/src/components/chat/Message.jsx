"use client"

import { useState } from "react"
import Image from "next/image"
import { useEditorStore } from "@/hooks/use-editor-store"
import { IconFile } from "@tabler/icons-react"

import HtmlRenderer from "@/components/chat/HtmlRenderer"
import { cn } from "@/lib/utils"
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
        <div className="mt-6 p-2 bg-red-100 border border-red-200 rounded-sm overflow-hidden">
          <HtmlRenderer htmlContent={functionArguments.delete_operation.content} />
        </div>
      )}
      {functionArguments.insert_operation?.content && (
        <div className="mt-2 p-2 bg-green-100 border border-green-200 rounded-sm  overflow-hidden">
          <HtmlRenderer htmlContent={functionArguments.insert_operation.content} />
        </div>
      )}
    </div>
  )
}

function AssistantMessage({ content, tool_calls, toolResponse }) {
  if (!content) {
    return
  }

  return (
    <div
      className={cn("flex items-center gap-4 p-4 bg-white rounded-2xl border-2 border-white", toolResponse && "pt-0")}>
      <div className="flex flex-col gap-2 w-full">
        {tool_calls?.length > 0 && (
          <div>
            {tool_calls.map(
              (tool_call) =>
                tool_call.function.name === "edit" && (
                  <EditToolCall key={tool_call.id} args={tool_call.function.arguments} />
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
    <div className="flex items-center gap-4 p-4 rounded-2xl bg-[#F6F6F8] max-w-max ml-auto border-2 border-white">
      <div className="flex flex-col">
        <div>{content}</div>
        {attachmentFiles?.length > 0 && (
          <div className="w-full flex flex-wrap gap-2 pt-2">
            {attachmentFiles.map((file, index) => (
              <div key={index} className="flex items-center justify-between w-[280px] rounded-lg">
                <div className="flex items-center gap-2 flex-1 min-w-0">
                  <IconFile className="size-4" />
                  <span className="text-xs text-gray-700 truncate">{file.split("/").at(-1)}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
