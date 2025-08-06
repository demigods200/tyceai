import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@radix-ui/react-accordion"
import { IconChevronRight, IconFolder } from "@tabler/icons-react"

import TyceIcon from "@/components/icons/tyce-icon"
import { cn } from "@/lib/utils"
import type { CommonProps, ToolCallPart } from "../types"

export default function ListToolCall(props: CommonProps & ToolCallPart) {
  const isLast = false
  const path = String(props.args?.path ?? "")
  const rawDepth = props.args?.depth
  const depth = rawDepth !== undefined && rawDepth !== null ? Number(rawDepth) : 0
  const showDepth = Number.isFinite(depth) && depth !== 0

  return (
    <div
      data-testid="list-tool-message"
      className={cn(
        "flex items-start gap-4 w-full px-4 pb-0 bg-white backdrop-blur-sm",
        isLast && "min-h-[calc(100dvh_-_300px)]",
      )}>
      <Accordion type="single" collapsible>
        <AccordionItem value={props.tool_name} className="border-b-0">
          <AccordionTrigger className="flex items-center justify-between transition-all [&[data-state=open]>svg:first-child]:rotate-90 text-sm text-gray-500 data-[state=closed]:cursor-pointer data-[state=open]:cursor-pointer">
            <IconChevronRight className="size-5 shrink-0 transition-transform duration-200" />
            <IconFolder className="size-5 mr-1" />
            Listing files
          </AccordionTrigger>

          <AccordionContent className="text-xs ml-5 transition-opacity data-[state=closed]:animate-accordion-up data-[state=closed]:opacity-0 data-[state=open]:animate-accordion-down data-[state=open]:opacity-100 text-gray-500">
            <div>Path: {path}</div>
            {showDepth && <div>Depth: {depth}</div>}
          </AccordionContent>

          {props.isLoading && props.isLast && (
            <TyceIcon className="ml-1 size-5 fill-white bg-primary p-1 rounded-full m-4 animate-pulse" />
          )}
        </AccordionItem>
      </Accordion>
    </div>
  )
}
