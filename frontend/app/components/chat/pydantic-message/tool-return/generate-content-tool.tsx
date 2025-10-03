import { useEditorStore } from "@/hooks/use-editor-store"
import useMessageStream from "@/hooks/use-message-stream"
import { getChange } from "@/tiptap/extensions/TrackChanges/utils"

import type { CommonProps, ToolReturnPart } from "../types"

export default function GenerateContentTool(props: CommonProps & ToolReturnPart) {
  const { editor } = useEditorStore()

  useMessageStream({
    ...props,
    onStreamStart() {
      if (editor) {
        const range = getChange(editor!.state, props.tool_call_id)
        if (range) {
          editor.chain().rejectChange(props.tool_call_id).run()
          editor.commands.enableTrackChanges()
          editor.chain().setMeta("suggestionId", props.tool_call_id).insertContentAt(range.from, props.content).run()
        }
      }
    },
  })

  return null
}
