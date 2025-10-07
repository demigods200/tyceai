import { useEditorStore } from "@/hooks/use-editor-store"
import useMessageStream from "@/hooks/use-message-stream"

import type { CommonProps, ToolReturnPart } from "../types"

export default function EditDocumentTool(props: CommonProps & ToolReturnPart) {
  const { editor } = useEditorStore()

  useMessageStream({
    ...props,
    onStreamStart() {
      if (!editor) {
        return
      }
      editor.commands.enableTrackChanges()
      editor.commands.applyAiChange(props.tool_call_id, props.content)
      editor.commands.disableTrackChanges()
    },
  })

  return null
}
