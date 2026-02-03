import type { CommonProps, ModelMessage, ToolReturnPart } from "../types"
import EditDocumentTool from "./edit-document-tool"
import SearchTool from "./search-tool"
import StyleDocumentTool from "./style-document-tool"

const TOOL_MESSAGE_COMPONENTS = {
  search_tool: SearchTool,
  read_pdf_tool: null,
  edit_tool: null,
  list_tool: null,
  edit_document_tool: EditDocumentTool,
  style_document_tool: StyleDocumentTool,
} as const

type ToolName = keyof typeof TOOL_MESSAGE_COMPONENTS

export default function ToolReturnPart(props: CommonProps & ToolReturnPart & { parentMessage?: ModelMessage }) {
  const Component = TOOL_MESSAGE_COMPONENTS[props.tool_name as ToolName]

  if (Component !== undefined) {
    return Component && <Component {...props} />
  }

  return (
    <div
      data-testid="default-tool-return-message"
      className="flex items-start gap-4 w-full mb-0! p-4 bg-white rounded-2xl shadow-[0px_4px_24px_-1px_rgba(0,0,0,0.10),inset_8px_8px_44px_0px_rgba(255,255,255,0.15),inset_20px_24px_64px_0px_rgba(182,199,213,0.20)] border-2 border-white backdrop-blur-sm">
      <div className="flex flex-col">
        <div>{props.tool_name}</div>
        <div>{JSON.stringify(props.content)}</div>
      </div>
    </div>
  )
}
