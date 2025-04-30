import { useEditorStore } from "@/hooks/use-editor-store"

import { Button } from "@/components/ui/button"
import { applyEditOperation } from "@/lib/aiEditUtils"

type Edit = { node_id: string; operation_type: "add" | "delete" | "replace"; content: string }

export default function EditToolV2({
  edits,
  explaination,
  isStreaming,
}: {
  edits: Edit[]
  explaination: string
  isStreaming: boolean
}) {
  const editor = useEditorStore((state) => state.editor)

  return (
    <div className="flex flex-col items-start gap-4 p-4 bg-white rounded-2xl border-2 border-white max-w-lg">
      <div className="flex flex-col gap-2 w-full">
        {edits?.map((edit) => {
          const oldContent = document.getElementById(edit.node_id)?.outerHTML
          const newContent = edit.content

          return (
            <div key={edit.node_id} className="w-full">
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

      {explaination}

      {!isStreaming && (
        <div className="flex flex-col gap-6 w-full items-start">
          <Button
            variant="primary"
            onClick={() => {
              for (const edit of edits) {
                applyEditOperation(editor, edit)
              }
            }}>
            Apply
          </Button>
        </div>
      )}
    </div>
  )
}
