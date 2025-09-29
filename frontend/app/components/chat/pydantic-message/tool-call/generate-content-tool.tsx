import EditorPreview from "@/components/editor/editor-preview"
import { cn } from "@/lib/utils"
import type { CommonProps, ToolCallPart } from "../types"

export default function GenerateContentTool({ args }: CommonProps & ToolCallPart) {
  return (
    <div>
      <p>ID: {args?.node_id}</p>
      <p>Type: {args?.operation_type}</p>
      <EditorPreview className={cn("max-w-[100cqi] px-6 rounded-xl [*]:border [*]:border-transparent")}>
        {args?.content}
      </EditorPreview>
    </div>
  )
}
