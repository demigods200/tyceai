import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useEditorStore } from "@/hooks/use-editor-store"
import DOMPurify from "dompurify"

import { Button } from "@/components/ui/button"
import { applyEditOperation } from "@/lib/aiEditUtils"
import { cn } from "@/lib/utils"

type Edit = { node_id: string; operation_type: "add" | "delete" | "replace"; content: string }

export default function EditToolV2({
  edits,
  explanation,
  plan_explanation,
  isStreaming,
}: {
  edits: Edit[]
  plan_explanation: string
  explanation: string
  isStreaming: boolean
}) {
  const editor = useEditorStore((state) => state.editor)
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const router = useRouter()

  return (
    <div className="flex flex-col items-start gap-4 p-4 bg-white rounded-2xl border-2 border-white max-w-[90%]">
      {plan_explanation}
      <div className="flex flex-col gap-2 w-full">
        {edits?.map((edit) => {
          const oldContent = document.getElementById(edit.node_id)?.outerHTML ?? ""
          const newContent = DOMPurify.sanitize(edit.content ?? "")

          return (
            <div key={edit.node_id} className="w-full group relative bg-[#F7F7F7] p-4 rounded-2xl">
              {oldContent && (
                <div
                  className={cn(
                    "ProseMirror [&>*]:mx-0! [&>*]:my-0!",
                    ["replace", "delete"].includes(edit.operation_type) && "bg-red-200",
                  )}
                  dangerouslySetInnerHTML={{ __html: oldContent }}
                />
              )}
              {newContent && (
                <div
                  className={cn(
                    "bg-green-200 ProseMirror [&>*]:mx-0! [&>*]:my-0! overflow-x-clip",
                    "[&>*]:last:after:content-['h'] [&>*]:last:after:rounded-full [&>*]:last:after:bg-green-500 [&>*]:last:after:w-2xs [&>*]:last:after:inline-block [&>*]:last:after:-translate-x-3/4 [&>*]:last:after:blur-xs [&>*]:last:after:animate-pulse",
                  )}
                  dangerouslySetInnerHTML={{ __html: newContent }}
                />
              )}
            </div>
          )
        })}
      </div>

      {!isStreaming && (
        <Button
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
    </div>
  )
}
