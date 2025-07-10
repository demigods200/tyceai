import { useState } from "react"
import { Portal } from "@radix-ui/react-tooltip"
import { NodeViewWrapper, type NodeViewProps } from "@tiptap/react"

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import PromptFieldForm from "./PromptFieldForm"

export default function Component(props: NodeViewProps) {
  const [open, setOpen] = useState(false)

  return (
    <NodeViewWrapper style={{ display: "contents" }}>
      <PromptFieldForm
        defaultValues={props.node.attrs}
        open={open}
        onOpenChange={setOpen}
        onSubmit={(attrs) => {
          props.updateAttributes(attrs)
        }}>
        <Tooltip open={!open && undefined}>
          <TooltipTrigger
            className="border border-transparent rounded px-1 mx-1"
            value={props.HTMLAttributes.value}
            asChild
            style={{
              backgroundColor: "#d4e5ff",
            }}>
            <span>{props.node.attrs.field}</span>
          </TooltipTrigger>
          <Portal>
            <TooltipContent style={{ maxWidth: 400 }}>{props.node.attrs.prompt}</TooltipContent>
          </Portal>
        </Tooltip>
      </PromptFieldForm>
    </NodeViewWrapper>
  )
}
