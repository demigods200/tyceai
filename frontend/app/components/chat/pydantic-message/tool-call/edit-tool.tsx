import { useEditorStore } from "@/hooks/use-editor-store"
import useWorkspace from "@/hooks/use-workspace"
import { useWorkspaceStore } from "@/stores/workspace-store"
import type { ChatEdit } from "@/types/chat"
import { IconArrowForward } from "@tabler/icons-react"
import { DOMSerializer } from "@tiptap/pm/model"
import DOMPurify from "dompurify"

import EditorPreview from "@/components/editor/editor-preview"
import { Button } from "@/components/ui/button"
import { applyEditOperation } from "@/lib/aiEditUtils"
import { NEW_DOCUMENT_ID } from "@/lib/constants"
import { cn } from "@/lib/utils"
import type { CommonProps, ToolCallPart } from "../types"

export default function EditToolCall({ isLoading, isLast, args }: CommonProps & ToolCallPart) {
  const { document_path, document_id } = args ?? {}
  const edits: ChatEdit[] = args?.edits ?? []

  const editor = useEditorStore((state) => state.editor)
  let fileName = document_path?.split("/").at(-1)
  const { openTab } = useWorkspace()

  return (
    <div
      data-testid="edit-tool-message"
      className={cn(
        "@container flex flex-col items-start gap-4 px-4 bg-white rounded-2xl border-2 border-white max-w-[90%]",
      )}>
      <div className="flex flex-col gap-2 w-full">
        {edits?.map((edit, idx) => {
          // NOTE: for backward compatibility of old messages that do not have `content_to_remove`
          if (!edit.content_to_remove) {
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
            edit.content_to_remove = oldNode?.outerHTML ?? ""
          }
          const newContent = DOMPurify.sanitize(edit.content ?? "")

          return (
            <div key={edit.node_id ?? idx} className="w-full group relative bg-[#F7F7F7] p-2 rounded-2xl">
              <Button
                variant="link"
                className="flex items-center gap-2 flex-1 min-w-0 mb-2 p-0 h-min"
                onClick={() => openTab({ documentId: document_id, mode: "editor" })}>
                <IconArrowForward className="size-4" />
                <span className="text-sm text-gray-700 truncate">{fileName}</span>
              </Button>
              {edit.content_to_remove && (
                <EditorPreview
                  className={cn(
                    "max-w-[100cqi] px-6 rounded-xl [*]:border [*]:border-transparent",
                    ["replace", "delete"].includes(edit.operation_type) && "bg-red-200",
                    edit.operation_type === "replace" && "rounded-b-none",
                  )}>
                  {edit.content_to_remove}
                </EditorPreview>
              )}
              {newContent && (
                <EditorPreview
                  className={cn(
                    "max-w-[100cqi] bg-green-200 px-6 rounded-xl [*]:border [*]:border-transparent",
                    edit.operation_type === "replace" && "rounded-t-none",
                  )}>
                  {newContent}
                </EditorPreview>
              )}
            </div>
          )
        })}
      </div>

      {!(isLoading && isLast) && edits?.length > 0 && (
        <Button
          data-testid="edit-tool-apply"
          id="apply-edits-button"
          className="ml-auto"
          variant="primary"
          onClick={() => {
            openTab({ documentId: document_id, mode: "editor" })
            // wait for editor to be available and document to be loaded
            let interval = setInterval(() => {
              const { editor, documentStatus } = useEditorStore.getState()
              const { currentTab } = useWorkspaceStore.getState()

              // For new documents, check if currentTab has no documentId
              const isNewDocument = !document_id || document_id === NEW_DOCUMENT_ID
              const isCorrectTab = isNewDocument ? !currentTab?.documentId : currentTab?.documentId === document_id

              if (!editor || !isCorrectTab || (!isNewDocument && documentStatus?.status !== "loaded")) {
                return
              }
              clearInterval(interval)
              let tr = editor.state.tr
              for (const edit of edits.toReversed()) {
                tr = applyEditOperation(editor, edit, tr)
              }
              editor.view.dispatch(tr)
            }, 10)
          }}>
          Apply
        </Button>
      )}
    </div>
  )
}
