import { useLayoutEffect, useRef } from "react"
import { IconCheck, IconX } from "@tabler/icons-react"
import { NodeViewProps, NodeViewWrapper } from "@tiptap/react"

import EditorPreview from "@/components/editor/editor-preview"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { acceptAIEdit, rejectAIEdit } from "./AIEditPlugin"

export default function Component(props: NodeViewProps) {
  const { getPos, editor, updateAttributes, node } = props
  const ref = useRef<React.ComponentRef<"div">>(null)

  useLayoutEffect(() => {
    ref.current.querySelectorAll("del").forEach((del) => {
      del.contentEditable = "false"
    })
  }, [])

  return (
    <NodeViewWrapper
      tabIndex={0}
      id={node.attrs["data-ai-edit-id"]}
      className={cn(
        "group relative border border-black/10 p-2 scroll-mb-40 scroll-mt-48 rounded-2xl my-2 transition-all z-0",
        "peer",
        "hover:not-[peer:hover]:z-1 hover:shadow-[0px_10px_20px_rgba(0,_0,_0,_0.05)] hover:rounded-br-none",
        "focus-within:z-1 focus-within:shadow-[0px_10px_20px_rgba(0,_0,_0,_0.05)] focus-within:rounded-br-none focus-within:border-blue-300 focus-visible:ring-transparent",
      )}>
      <div
        ref={ref}
        className={cn(
          "w-full ProseMirror [&_ins]:bg-green-200 [&_ins]:no-underline [&_del]:bg-red-200 [&_del]:no-underline focus-within:outline-0 px-6",
          "[&_td:has(ins:only-child)]:bg-green-200 [&_td:has(del:only-child)]:bg-red-200 [&_th:has(ins:only-child)]:bg-green-200! [&_th:has(del:only-child)]:bg-red-200!",
        )}
        contentEditable
        onBlur={(e) => updateAttributes({ changes: e.currentTarget.innerHTML })}
        dangerouslySetInnerHTML={{ __html: node.attrs.changes }}
      />
      <div
        className={cn(
          "border border-black/10 absolute top-full right-[-1px] font-inter hidden max-w-min items-center gap-2 p-2 ml-auto tabular-nums animate-in slide-in-from-top-2 fade-in transition-all rounded-b-2xl border-t-[#FBFBFB]! bg-[#FBFBFB]",
          "group-hover:z-1 group-hover:flex group-hover:shadow-[0px_10px_20px_rgba(0,_0,_0,_0.05)]",
          "group-focus-within:z-1 group-focus-within:flex group-focus-within:shadow-[0px_10px_20px_rgba(0,_0,_0,_0.05)] group-focus-within:border-blue-300",
        )}>
        <Button
          variant="ghost"
          className="tracking-tight text-[#EC6060] border border-[#F8D2D2] text-xs hover:bg-red-600 hover:text-white px-2 py-0 h-6 gap-1 [&_svg]:size-4"
          onClick={() => {
            rejectAIEdit(editor.view, getPos())
          }}>
          <IconX />
          Reject
        </Button>
        <Button
          variant="ghost"
          className="tracking-tight bg-[#DFF7DF] text-[#3D663D] text-xs hover:bg-green-600 hover:text-white px-2 py-0 h-6 gap-1 [&_svg]:size-4"
          onClick={() => {
            acceptAIEdit(editor.view, getPos())
          }}>
          <IconCheck />
          Accept
        </Button>
      </div>
    </NodeViewWrapper>
  )
}
