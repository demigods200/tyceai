import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useEditorStore } from "@/hooks/use-editor-store"
import { DOMSerializer } from "@tiptap/pm/model"
import DOMPurify from "dompurify"

import EditorPreview from "@/components/editor/editor-preview"
import TyceIcon from "@/components/shared/tyce-icon"
import { Button } from "@/components/ui/button"
import { applyEditOperation } from "@/lib/aiEditUtils"
import { cn } from "@/lib/utils"

type Edit = { node_id: string; operation_type: "add" | "delete" | "replace"; content: string }

export default function EditToolV2({
  edits,
  explanation,
  plan_explanation,
  isLast,
  isStreaming,
}: {
  edits: Edit[]
  plan_explanation: string
  explanation: string
  isLast: boolean
  isStreaming: boolean
}) {
  const editor = useEditorStore((state) => state.editor)
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const router = useRouter()

  return (
    <div
      className={cn(
        "@container flex flex-col items-start gap-4 p-4 bg-white rounded-2xl border-2 border-white max-w-[90%]",
        isLast && "min-h-[calc(100dvh_-_350px)]",
      )}>
      {plan_explanation}
      <div className="flex flex-col gap-2 w-full">
        {edits?.map((edit) => {
          let oldNode = document.getElementById(edit.node_id)
          if (!oldNode && editor) {
            // ProseMirror doesn't allow attaching attrs to table dom element
            // So we have to create the old html from the schema
            const serializer = DOMSerializer.fromSchema(editor.schema)
            const tableNode = editor.$doc.querySelector("table", { id: edit.node_id })
            if (tableNode) {
              oldNode = serializer.serializeNode(tableNode.node) as HTMLElement
            }
          }
          const newContent = DOMPurify.sanitize(edit.content ?? "")

          return (
            <div key={edit.node_id} className="w-full group relative bg-[#F7F7F7] p-4 rounded-2xl">
              {oldNode && (
                <EditorPreview
                  className={cn(
                    "max-w-[100cqi] px-6",
                    ["replace", "delete"].includes(edit.operation_type) && "bg-red-200",
                  )}>
                  {oldNode.outerHTML}
                </EditorPreview>
              )}
              {newContent && (
                <EditorPreview key={newContent} className="bg-green-200 px-6">
                  {newContent}
                </EditorPreview>
              )}
            </div>
          )
        })}
      </div>

      {!isStreaming && (
        <Button
          id="apply-edits-button"
          className="ml-auto"
          variant="primary"
          onClick={() => {
            let tr = editor.state.tr
            for (const edit of edits.toReversed()) {
              tr = applyEditOperation(editor, edit, tr)
            }
            editor.view.dispatch(tr)

            const params = new URLSearchParams(searchParams.toString())
            if (params.get("mode") === "chat") {
              params.set("mode", "both")
              router.replace(pathname + "?" + params.toString())
            }
          }}>
          Apply
        </Button>
      )}

      {explanation}
      {isStreaming && isLast && (
        <TyceIcon className="ml-1 size-5 fill-white bg-primary p-1 rounded-full m-4 animate-pulse" />
      )}
    </div>
  )
}
