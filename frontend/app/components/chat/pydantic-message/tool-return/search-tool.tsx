import SourcePreview from "../../source-preview"
import type { ToolReturnPart } from "../types"

export default function SearchTool(props: ToolReturnPart) {
  return (
    <div className="w-full">
      <SourcePreview>{JSON.stringify(props.content)}</SourcePreview>
    </div>
  )
}
