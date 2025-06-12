import { ToolMessageProps } from "."
import SourcePreview from "../SourcePreview"

export default function KnowledgeBaseTool({ content }: ToolMessageProps) {
  return <SourcePreview>{content}</SourcePreview>
}
