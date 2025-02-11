import { Portal } from "@radix-ui/react-tooltip"
import { NodeViewWrapper, useCurrentEditor } from "@tiptap/react"

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import PromptFieldForm from "./PromptFieldForm"

export default function Component(props) {
  const { editor } = useCurrentEditor()

  return (
    <NodeViewWrapper style={{ display: "contents" }}>
      <PromptFieldForm
        defaultValues={props.node.attrs}
        onSubmit={(attrs) => {
          props.updateAttributes(attrs)
        }}>
        <Tooltip open={!editor.isActive("promptField") && undefined}>
          <TooltipTrigger
            className="border border-transparent rounded px-1 mx-1"
            value={props.HTMLAttributes.value}
            asChild
            style={{
              color: "black",
              fontFamily: "Times New Roman",
                backgroundColor: "#d4e5ff"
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
