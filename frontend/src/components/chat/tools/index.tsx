import type { ToolMessage as ToolMessageType } from "@/types/chat"

import EditTool from "./EditTool"
import KnowledgeBaseTool from "./KnowledgeBaseTool"

const TOOL_MESSAGE_COMPONENTS = {
  knowledge_base_tool: KnowledgeBaseTool,
  edit: EditTool,
}

export type ToolMessageProps = ToolMessageType & { name: string; args: Record<string, unknown> }

export default function ToolMessage(props: ToolMessageProps) {
  const Component = TOOL_MESSAGE_COMPONENTS[props.name]

  if (Component) {
    return <Component {...props} />
  }

  return (
    <div className="flex items-start gap-4 w-full mb-0! p-4 bg-white rounded-2xl shadow-[0px_4px_24px_-1px_rgba(0,0,0,0.10),inset_8px_8px_44px_0px_rgba(255,255,255,0.15),inset_20px_24px_64px_0px_rgba(182,199,213,0.20)] border-2 border-white backdrop-blur-sm">
      <div className="flex flex-col">
        <div>{props.name}</div>
        <div>
          {Object.entries(props.args).map(([key, val]) => (
            <div key={key} className="flex gap-2">
              <span className="capitalize font-bold">{key}:</span>
              <span>{String(val)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
