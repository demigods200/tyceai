import { ToolMessageProps } from "."
import SourcePreview from "../SourcePreview"

export default function KnowledgeBaseTool({ content }: ToolMessageProps) {
  return (
    <div className="p-4 pb-0">
      <SourcePreview>{content}</SourcePreview>
    </div>
  )
}
