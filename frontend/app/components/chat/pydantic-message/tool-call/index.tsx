import type { CommonProps, ModelMessage, ToolCallPart } from "../types"
import EditDocumentTool from "./edit-document-tool"
import EditToolCall from "./edit-tool"
import ListToolCall from "./list-tool"
import ReadPdfToolCall from "./read-pdf-tool"
import SearchToolCall from "./search-tool"
import StyleDocumentTool from "./style-document-tool"

const TOOL_MESSAGE_COMPONENTS = {
  search_tool: SearchToolCall,
  edit_tool: EditToolCall,
  read_pdf_tool: ReadPdfToolCall,
  list_tool: ListToolCall,
  edit_document_tool: EditDocumentTool,
  style_document_tool: StyleDocumentTool,
} as const

type ToolName = keyof typeof TOOL_MESSAGE_COMPONENTS

export default function ToolCallPart(props: CommonProps & ToolCallPart & { parentMessage?: ModelMessage }) {
  const Component = TOOL_MESSAGE_COMPONENTS[props.tool_name as ToolName]

  if (Component) {
    return <Component {...props} />
  }

  return (
    <div
      data-testid="default-tool-message"
      className="flex items-start gap-4 w-full mb-0! px-4 bg-white rounded-2xl shadow-[0px_4px_24px_-1px_rgba(0,0,0,0.10),inset_8px_8px_44px_0px_rgba(255,255,255,0.15),inset_20px_24px_64px_0px_rgba(182,199,213,0.20)] border-2 border-white backdrop-blur-sm">
      <div className="flex flex-col">
        <div>{props.tool_name}</div>
        <div>{JSON.stringify(props.args)}</div>
      </div>
    </div>
  )
}
