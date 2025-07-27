import type { ToolMessage as ToolMessageType } from "@/types/chat"

import TyceIcon from "@/components/icons/tyce-icon"
import KnowledgeBaseTool from "./knowledge-base-tool"

const TOOL_MESSAGE_COMPONENTS = {
  knowledge_base_tool: KnowledgeBaseTool,
} as const

type ToolName = keyof typeof TOOL_MESSAGE_COMPONENTS

export type ToolMessageProps = ToolMessageType & {
  name: string
  args: Record<string, unknown>
  isStreaming: boolean
  isLast: boolean
}

export default function ToolMessage(props: ToolMessageProps) {
  const Component = TOOL_MESSAGE_COMPONENTS[props.name as ToolName]

  if (Component) {
    return <Component {...props} />
  }

  return (
    <div
      data-testid="default-tool-message"
      className="flex items-start gap-4 w-full mb-0! p-4 bg-white rounded-2xl shadow-[0px_4px_24px_-1px_rgba(0,0,0,0.10),inset_8px_8px_44px_0px_rgba(255,255,255,0.15),inset_20px_24px_64px_0px_rgba(182,199,213,0.20)] border-2 border-white backdrop-blur-sm">
      <div className="flex flex-col">
        <div>{props.name}</div>
        <div>
          {Object.entries(props.args ?? {}).map(([key, val]) => (
            <div key={key} className="flex gap-2">
              <span className="capitalize font-bold">{key}:</span>
              <span>{String(val)}</span>
            </div>
          ))}
        </div>
        {props.isStreaming && props.isLast && (
          <TyceIcon className="ml-1 size-5 fill-white bg-primary p-1 rounded-full m-4 animate-pulse" />
        )}
      </div>
    </div>
  )
}
