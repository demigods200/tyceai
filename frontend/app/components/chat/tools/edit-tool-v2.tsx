import { useEffect, useState } from "react"
import { useEditorStore } from "@/hooks/use-editor-store"
import useTabs from "@/hooks/use-tabs"
import { useTabStore } from "@/stores/tab-store"
import type { ChatEdit } from "@/types/chat"
import { TooltipPortal } from "@radix-ui/react-tooltip"
import { IconArrowForward } from "@tabler/icons-react"
import type { NodePos } from "@tiptap/core"
import { DOMSerializer } from "@tiptap/pm/model"
import DOMPurify from "dompurify"

import EditorPreview from "@/components/editor/editor-preview"
import TyceIcon from "@/components/icons/tyce-icon"
import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { applyEditOperation } from "@/lib/aiEditUtils"
import { NEW_DOCUMENT_ID } from "@/lib/constants"
import { cn } from "@/lib/utils"

export default function EditToolV2({
  edits,
  document_path,
  document_id,
  explanation,
  plan_explanation,
  isLast,
  isStreaming,
}: {
  edits: ChatEdit[]
  document_path: string
  document_id: string
  plan_explanation: string
  explanation: string
  isLast: boolean
  isStreaming: boolean
}) {
  const editor = useEditorStore((state) => state.editor)
  const { currentTab, tabs } = useTabStore()
  const { openById, openNewTab, switchTab } = useTabs()
  let fileName = document_path?.split("/").at(-1) ?? "New Document.tc"
  const [pendingEdits, setPendingEdits] = useState<NodePos[]>([])
  const [showTip, setShowTip] = useState(false)

  useEffect(() => {
    editor?.on("update", ({ editor }) => {
      const edits = editor.$doc.querySelectorAll("AIEdit")
      setPendingEdits(edits)
    })

    return () => {
      editor?.off("update")
    }
  }, [editor])

  function openOrSwitchTab() {
    // 1. New document case (when document_id is NEW_DOCUMENT_ID or falsy)
    if (!document_id || document_id === NEW_DOCUMENT_ID) {
      // If current tab is already a new document, just switch to it
      if (currentTab && !currentTab.documentId) {
        return switchTab(currentTab)
      }
      // Otherwise open a new tab
      return openNewTab()
    }

    // 2. Existing document case
    if (currentTab && currentTab.documentId === document_id) {
      return switchTab(currentTab)
    }
    const tab = tabs.find((tab) => tab.documentId === document_id)
    if (tab) {
      switchTab(tab)
    } else {
      openById(document_id)
    }
  }

  return (
    <div
      data-testid="edit-tool-message"
      className={cn(
        "@container flex flex-col items-start gap-4 p-4 bg-white rounded-2xl border-2 border-white max-w-[90%]",
        isLast && "min-h-[calc(100dvh_-_350px)]",
      )}>
      {plan_explanation}
      <div className="flex flex-col gap-2 w-full">
        {edits?.map((edit) => {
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
            <div key={edit.node_id} className="w-full group relative bg-[#F7F7F7] p-2 rounded-2xl">
              <Button
                variant="link"
                className="flex items-center gap-2 flex-1 min-w-0 mb-2 p-0 h-min"
                onClick={openOrSwitchTab}>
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

      {!isStreaming && edits?.length > 0 && (
        <Tooltip
          open={showTip}
          onOpenChange={(open) => {
            if (!open) {
              setShowTip(open)
            } else {
              if (pendingEdits.length > 0) {
                setShowTip(open)
              }
            }
          }}>
          <TooltipTrigger asChild>
            <Button
              data-testid="edit-tool-apply"
              id="apply-edits-button"
              className={cn(
                "ml-auto",
                pendingEdits.length > 0 &&
                  "opacity-50 bg-[#D9D9D9] hover:bg-[#D9D9D9] text-gray-500 hover:text-gray-500 cursor-auto",
              )}
              variant="primary"
              onClick={() => {
                if (pendingEdits.length > 0) {
                  const dom = document.getElementById(pendingEdits.at(0)?.attributes["data-ai-edit-id"])
                  if (dom) {
                    dom.scrollIntoView({ behavior: "smooth" })
                    dom.focus()
                  }
                  return
                }
                openOrSwitchTab()
                // wait for editor to be available and document to be loaded
                let interval = setInterval(() => {
                  const { editor, documentStatus } = useEditorStore.getState()
                  const { currentTab } = useTabStore.getState()

                  // For new documents, check if currentTab has no documentId
                  const isNewDocument = !document_id || document_id === NEW_DOCUMENT_ID
                  const isCorrectTab = isNewDocument ? !currentTab?.documentId : currentTab?.documentId === document_id

                  if (!editor || !isCorrectTab || documentStatus?.status !== "loaded") {
                    return
                  }
                  clearInterval(interval)
                  let tr = editor.state.tr
                  for (const edit of edits.toReversed()) {
                    tr = applyEditOperation(editor, edit, tr)
                  }
                  document.getElementById(edits[0].node_id)?.scrollIntoView({ behavior: "smooth" })
                  editor.view.dispatch(tr)
                }, 10)
              }}>
              Apply
            </Button>
          </TooltipTrigger>
          <TooltipPortal>
            <TooltipContent>Editor has pending edits to review</TooltipContent>
          </TooltipPortal>
        </Tooltip>
      )}

      {explanation}
      {isStreaming && isLast && (
        <TyceIcon className="ml-1 size-5 fill-white bg-primary p-1 rounded-full m-4 animate-pulse" />
      )}
    </div>
  )
}
