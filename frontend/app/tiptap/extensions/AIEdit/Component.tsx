import { useLayoutEffect, useRef } from "react"
import { IconCheck, IconX } from "@tabler/icons-react"
import { DOMParser } from "@tiptap/pm/model"
import { elementFromString, NodeViewWrapper, type NodeViewProps } from "@tiptap/react"

import { Button } from "@/components/ui/button"
import { acceptAIEdit, rejectAIEdit } from "@/lib/aiEditUtils"
import { cn } from "@/lib/utils"

export default function Component(props: NodeViewProps) {
  const { getPos, editor, updateAttributes, node } = props
  const ref = useRef<React.ComponentRef<"div">>(null)

  const parser = DOMParser.fromSchema(editor.schema)
  const parsedDoc = parser.parse(elementFromString(node.attrs.addition))

  // whether edit has more than one node
  const hasMoreNodes = (parsedDoc.content.content.at(0)?.content.content.length ?? 0) > 1
  const showInline = node.attrs.operation_type === "replace" && !hasMoreNodes && node.attrs.changes.startsWith("<p")
  const pos = getPos()
  const isListItem = showInline && pos !== undefined && editor.$pos(pos).node.type.name === "listItem"

  useLayoutEffect(() => {
    ref.current?.querySelectorAll("del").forEach((del) => {
      del.onclick = (e) => e.preventDefault()
      del.contentEditable = "false"
    })
  }, [])

  const isTableCell = pos !== undefined && editor.$pos(pos).parent?.node.type.name === "tableRow"

  return (
    <NodeViewWrapper
      tabIndex={0}
      data-testid="edit-tool-preview"
      id={node.attrs["data-ai-edit-id"]}
      className={cn(
        "group relative border border-transparent scroll-mb-40 scroll-mt-48 transition-all z-0 [&_br.ProseMirror-trailingBreak]:hidden @container",
        "peer",
        "hover:not-[peer:hover]:z-20",
        "focus-within:z-1 focus-within:border-primary focus-visible:ring-transparent",
        !isTableCell && "my-2 rounded-2xl ",
        isTableCell && "min-h-full",
        showInline && "border-neutral-300 hover:rounded-br-none focus-within:rounded-br-none",
        isListItem && "max-w-full",
      )}>
      {showInline ? (
        <div
          ref={ref}
          className={cn(
            "min-w-full [&_ins]:bg-green-200 [&_ins]:no-underline [&_del]:bg-red-200 [&_del]:no-underline focus-within:outline-0",
            "[&_td:has(ins:only-child)]:bg-green-200 [&_td:has(del:only-child)]:bg-red-200 [&_th:has(ins:only-child)]:bg-green-200! [&_th:has(del:only-child)]:bg-red-200!",
            !isTableCell && "px-4",
            isTableCell && "[&_p]:first-of-type:mt-0 [&_p]:last-of-type:!mb-0",
          )}
          contentEditable
          onBlur={(e) => updateAttributes({ changes: e.currentTarget.innerHTML })}
          dangerouslySetInnerHTML={{ __html: node.attrs.changes }}
        />
      ) : (
        <>
          {["delete", "replace"].includes(node.attrs.operation_type) && (
            <div
              ref={ref}
              className={cn(
                "ProseMirror bg-red-200 rounded-2xl focus-within:outline-0 [*]:border [*]:border-transparent px-4 py-2",
                node.attrs.operation_type === "replace" && "rounded-b-none",
              )}
              contentEditable={false}
              onBlur={(e) => updateAttributes({ deletion: e.currentTarget.innerHTML })}
              dangerouslySetInnerHTML={{ __html: node.attrs.deletion }}
            />
          )}
          {node.attrs.addition && (
            <div
              ref={ref}
              className={cn(
                "ProseMirror bg-green-200 rounded-2xl focus-within:outline-0 [*]:border [*]:border-transparent px-4 py-2",

                node.attrs.operation_type === "replace" && "rounded-t-none",
              )}
              contentEditable
              onBlur={(e) => updateAttributes({ addition: e.currentTarget.innerHTML })}
              dangerouslySetInnerHTML={{ __html: node.attrs.addition }}
            />
          )}
        </>
      )}
      <div className={cn("absolute top-full right-[-1px] z-50")}>
        <div
          className={cn(
            "border border-transparent !font-inter hidden max-w-min items-center gap-2 p-2 ml-auto tabular-nums animate-in slide-in-from-top-2 fade-in transition-all rounded-b-2xl",
            "group-hover:z-1 group-hover:flex",
            "group-focus-within:z-1 group-focus-within:flex",
            showInline && "bg-[#fbfbfb] rounded-b-2xl border-black/10 border-t-[#FBFBFB]",
            showInline && "group-hover:shadow-[0px_10px_20px_rgba(0,_0,_0,_0.05)]",
            showInline &&
              "group-focus-within:shadow-[0px_10px_20px_rgba(0,_0,_0,_0.05)] group-focus-within:border-blue-300",
            "@max-[200px]:mt-2 @max-[200px]:rounded-t-2xl @max-[200px]:shadow-neutral-400 @max-[200px]:border-neutral-200",
          )}>
          <Button
            variant="ghost"
            data-testid="edit-tool-reject"
            className="tracking-tight text-[#EC6060] border border-[#F8D2D2] text-xs bg-white hover:bg-red-600 hover:text-white px-2 py-0 h-6 gap-1 [&_svg]:size-4"
            onClick={() => {
              const tr = rejectAIEdit(editor, pos!, editor.state.tr)
              editor.view.dispatch(tr)
            }}>
            <IconX />
            Reject
          </Button>
          <Button
            variant="ghost"
            data-testid="edit-tool-accept"
            className="tracking-tight bg-[#DFF7DF] text-[#3D663D] text-xs hover:bg-green-600 hover:text-white px-2 py-0 h-6 gap-1 [&_svg]:size-4"
            onClick={() => {
              const tr = acceptAIEdit(editor, pos!, editor.state.tr)
              editor.view.dispatch(tr)
            }}>
            <IconCheck />
            Accept
          </Button>
        </div>
      </div>
    </NodeViewWrapper>
  )
}
