import type { ToolMessage } from "@/types/chat"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@radix-ui/react-accordion"
import { IconBook, IconChevronRight } from "@tabler/icons-react"

import TyceIcon from "@/components/icons/tyce-icon"
import { cn } from "@/lib/utils"

export type ToolMessageProps = ToolMessage & {
  name: string
  args: Record<string, unknown>
  isStreaming: boolean
  isLast: boolean
}

export default function KnowledgeBaseTool({ name, args, isLast, isStreaming }: ToolMessageProps) {
  return (
    <div
      data-testid="knowledge-tool-message"
      className={cn(
        "flex items-start gap-4 w-full p-4 pb-0 bg-white backdrop-blur-sm",
        isLast && "min-h-[calc(100dvh_-_300px)]",
      )}>
      <Accordion type="single" collapsible>
        <AccordionItem value={name} className="border-b-0">
          <AccordionTrigger className="flex items-center justify-between transition-all [&[data-state=open]>svg:first-child]:rotate-90 text-sm text-gray-500 data-[state=closed]:cursor-pointer data-[state=open]:cursor-pointer">
            <IconChevronRight className="size-5 shrink-0 transition-transform duration-200" />
            <IconBook className="size-5 mr-1" />
            Search Query
          </AccordionTrigger>
          <AccordionContent className="text-sm transition-opacity data-[state=closed]:animate-accordion-up data-[state=closed]:opacity-0 data-[state=open]:animate-accordion-down data-[state=open]:opacity-100 text-gray-500">
            {String(args?.query_text)}
          </AccordionContent>
          {isStreaming && isLast && (
            <TyceIcon className="ml-1 size-5 fill-white bg-primary p-1 rounded-full m-4 animate-pulse" />
          )}
        </AccordionItem>
      </Accordion>
    </div>
  )
}
