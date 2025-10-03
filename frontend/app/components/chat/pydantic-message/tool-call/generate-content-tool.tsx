import { useEditorStore } from "@/hooks/use-editor-store"
import useMessageStream from "@/hooks/use-message-stream"
import { getChange } from "@/tiptap/extensions/TrackChanges/utils"
import { getRangeByNodeId } from "@/tiptap/extensions/UniqueID/utils"
import { IconEditCircle, IconLoader2 } from "@tabler/icons-react"
import DOMPurify from "dompurify"

import EditorPreview from "@/components/editor/editor-preview"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { cn } from "@/lib/utils"
import type { CommonProps, ToolCallPart } from "../types"

export default function GenerateContentTool(props: CommonProps & ToolCallPart) {
  const { args, isLoading, isLast } = props

  const { editor } = useEditorStore()

  useMessageStream({
    ...props,
    onStreamStart() {
      editor?.commands.enableTrackChanges()
    },
    onStream() {
      if (!args?.content || !args?.node_id || !editor) {
        return
      }

      try {
        console.log(`applying ${props.tool_call_id}`)
        const range = getChange(editor.state, props.tool_call_id)
        if (range) {
          editor.commands.rejectChange(props.tool_call_id)
          editor.chain().setMeta("suggestionId", props.tool_call_id).insertContentAt(range.from, args.content).run()
        } else {
          const nodeRange = getRangeByNodeId(editor.state, args.node_id)
          if (nodeRange) {
            let chain = editor.chain().setMeta("suggestionId", props.tool_call_id)
            if (args.operation_type === "insert") {
              chain = chain.insertContentAt(nodeRange.to + 1, args.content)
            }
            if (args.operation_type === "replace") {
              chain = chain.insertContentAt(nodeRange, args.content)
            }
            if (args.operation_type === "delete") {
              chain = chain.deleteRange(nodeRange)
            }
            chain.run()
          }
        }
      } catch (e) {
        console.log({ e })
      }
    },
    onStreamEnd() {
      editor?.commands.disableTrackChanges()
    },
  })

  const suffix = isLoading && isLast ? "ing" : "ed"
  const document_id = false
  const newContent = DOMPurify.sanitize(args?.content ?? "")

  return (
    <div>
      <Collapsible className="w-full data-[state=open]:bg-[#F7F7F7] rounded-2xl py-2 transition-colors">
        <CollapsibleTrigger className="flex gap-2 data-[state=open]:pl-3 items-center transition-all text-sm text-gray-500">
          <IconEditCircle className="size-4" />
          <span className="inline-flex items-center gap-1 text-sm text-gray-700 truncate">
            {document_id ? `Edit${suffix} ${""}` : `Creat${suffix} New Document`}
            {isLoading && isLast && <IconLoader2 className="inline size-4 animate-spin" />}
          </span>
        </CollapsibleTrigger>
        <CollapsibleContent className="text-sm text-gray-500 overflow-hidden data-[state=open]:animate-accordion-down data-[state=closed]:animate-accordion-up ease-in-out">
          {args?.node_id && (
            <div key={args.node_id} className="w-full group relative p-2 rounded-2xl">
              tool_id: {props.tool_call_id}
              <br />
              id: {args.node_id}
              <br />
              op: {args.operation_type}
              {newContent && (
                <EditorPreview
                  className={cn("max-w-[100cqi] bg-green-200 px-6 rounded-xl [*]:border [*]:border-transparent")}>
                  {newContent}
                </EditorPreview>
              )}
            </div>
          )}
        </CollapsibleContent>
      </Collapsible>
    </div>
  )
}
