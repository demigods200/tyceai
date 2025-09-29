import EditorPreview from "@/components/editor/editor-preview"
import { cn } from "@/lib/utils"
import type { CommonProps, ToolReturnPart } from "../types"

export default function GenerateContentTool({ content }: CommonProps & ToolReturnPart) {
  return (
    <div>
      <EditorPreview className={cn("max-w-[100cqi] px-6 rounded-xl [*]:border [*]:border-transparent")}>
        {content}
      </EditorPreview>
    </div>
  )
}
