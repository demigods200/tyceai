import { Portal } from "@radix-ui/react-tooltip"
import { NodeViewWrapper } from "@tiptap/react"

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import PromptFieldForm from "./PromptFieldForm"

export default function Component(props) {
  console.log(props)

  return (
    <NodeViewWrapper style={{ display: "contents" }}>
      <PromptFieldForm
        defaultValues={props.node.attrs}
        onSubmit={(attrs) => {
          props.updateAttributes(attrs)
        }}>
        <Tooltip className>
          <TooltipTrigger
            className="border border-black rounded px-1 mx-1 bg-white font-serif"
            value={props.HTMLAttributes.value}
            asChild
            style={{
              color: "black",
              fontFamily: "Times New Roman",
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
