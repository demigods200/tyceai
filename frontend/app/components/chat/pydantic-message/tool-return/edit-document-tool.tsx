import useMessageStream from "@/hooks/use-message-stream"
import useWorkspace from "@/hooks/use-workspace"

import { Button } from "@/components/ui/button"
import { waitForDocument } from "@/lib/tiptap"
import type { CommonProps, ToolReturnPart } from "../types"

export default function EditDocumentTool(props: CommonProps & ToolReturnPart) {
  const { openTab } = useWorkspace()

  async function applyEdit() {
    const { document_id, operation, node_id, content } = props.content
    openTab({ documentId: document_id, mode: "both" })
    const editor = await waitForDocument(document_id ?? undefined)

    editor.commands.enableTrackChanges()
    editor.commands.applyContent(props.tool_call_id, node_id, operation, content)
    editor.commands.disableTrackChanges()
  }

  useMessageStream({
    ...props,
    onStreamEnd: applyEdit,
  })

  return (
    <Button variant="ghost" size="sm" onClick={applyEdit}>
      Apply
    </Button>
  )
}
