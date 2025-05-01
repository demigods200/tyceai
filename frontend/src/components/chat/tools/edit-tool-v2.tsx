import { useState } from "react"
import { useEditorStore } from "@/hooks/use-editor-store"

import { Button } from "@/components/ui/button"
import { applyEditOperation } from "@/lib/aiEditUtils"

type Edit = { node_id: string; operation_type: "add" | "delete" | "replace"; content: string }

export default function EditToolV2({
  edits,
  explaination,
  plan,
  isStreaming,
}: {
  edits: Edit[]
  plan: string
  explaination: string
  isStreaming: boolean
}) {
  const editor = useEditorStore((state) => state.editor)
  const [applied, setApplied] = useState<string[]>([])

  return (
    <div className="flex flex-col items-start gap-4 p-4 bg-white rounded-2xl border-2 border-white max-w-lg">
      {plan}
      <div className="flex flex-col gap-2 w-full">
        {edits?.map((edit) => {
          const oldContent = document.getElementById(edit.node_id)?.outerHTML
          const newContent = edit.content

          return (
            <div key={edit.node_id} className="w-full group relative">
              <div className="hidden group-hover:flex group-focus-visible:flex items-center gap-2 absolute top-0 mb-12 right-0 animate-in slide-in-from-right-2 fade-in transition-all z-1">
                <Button
                  variant="ghost"
                  className="bg-primary text-white! text-xs hover:bg-primary/90 px-2 h-6"
                  onClick={() => {
                    applyEditOperation(editor, edit)
                    setApplied((old) => old.concat([edit.node_id]))
                  }}>
                  Apply
                </Button>
              </div>
              <div
                className="w-full ProseMirror bg-red-300 [&>*]:my-0!"
                dangerouslySetInnerHTML={{ __html: oldContent }}
              />
              <div
                className="w-full ProseMirror bg-green-300 [&>*]:my-0!"
                dangerouslySetInnerHTML={{ __html: newContent }}
              />
            </div>
          )
        })}
      </div>

      {!isStreaming && (
        <div className="flex flex-col gap-6 w-full items-start">
          <Button
            variant="primary"
            onClick={() => {
              const unappliedEdits = edits.filter((edit) => !applied.includes(edit.node_id))
              let tr = editor.state.tr
              for (const edit of unappliedEdits.toReversed()) {
                tr = applyEditOperation(editor, edit, tr)
              }
              editor.view.dispatch(tr)
            }}>
            Apply All
          </Button>
        </div>
      )}

      {explaination}
    </div>
  )
}
