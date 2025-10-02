import { useRef } from "react"
import { useEditorStore } from "@/hooks/use-editor-store"
import useMessageStream from "@/hooks/use-message-stream"
import { getChanges } from "@/tiptap/extensions/TrackChanges/utils"
import { getRangeByNodeId } from "@/tiptap/extensions/UniqueID/utils"
import { IconEditCircle, IconLoader2 } from "@tabler/icons-react"
import { createNodeFromContent } from "@tiptap/core"
import { Node } from "@tiptap/pm/model"
import DOMPurify from "dompurify"

import EditorPreview from "@/components/editor/editor-preview"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { cn } from "@/lib/utils"
import type { CommonProps, ToolCallPart } from "../types"

export default function GenerateContentTool({ args, isLoading, isLast }: CommonProps & ToolCallPart) {
  const { editor } = useEditorStore()
  const oldContent = useRef<string | undefined>(undefined)
  const from = useRef<number | null>(null)

  useMessageStream({
    args,
    isLast,
    isLoading,
    onStreamStart() {
      oldContent.current = editor?.getHTML()
      editor?.commands.enableTrackChanges()
    },
    onStream() {
      // if (document_path) {
      //   openOrSwitchTab()
      // }

      if (args && editor) {
        if (!args.content || !args.node_id) {
          return
        }
        const range = getRangeByNodeId(editor.state, args.node_id)
        const newChangeId = getChanges(editor!.state)

        try {
          if (!from.current && range) {
            from.current = range.from
            editor.chain().insertContentAt(range, args.content).run()
          } else if (from.current) {
            editor.chain().rejectChange(newChangeId.at(-1)!).run()
            editor.chain().insertContentAt(from.current, args.content).run()
          }
        } catch (e) {
          console.log({ e })
        }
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
        <CollapsibleContent className="text-sm text-gray-500 overflow-hidden data-[state=open]:animate-accordion-down data-[state=closed]:animate-accordion-up">
          {args?.node_id && (
            <div key={args.node_id} className="w-full group relative p-2 rounded-2xl">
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
