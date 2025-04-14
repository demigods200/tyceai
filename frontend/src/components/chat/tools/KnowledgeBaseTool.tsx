import type { ToolMessage } from "@/types/chat"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@radix-ui/react-accordion"
import { IconBook, IconChevronRight } from "@tabler/icons-react"

export type ToolMessageProps = ToolMessage & { name: string; args: Record<string, unknown> }

export default function KnowledgeBaseTool({ name, args, content }: ToolMessageProps) {
  return (
    <div className="flex items-start gap-4 w-full px-4 bg-white backdrop-blur-sm">
      <Accordion type="single" collapsible>
        <AccordionItem value={name} className="border-b-0">
          <AccordionTrigger className="flex items-center justify-between mb-4 transition-all [&[data-state=open]>svg:first-child]:rotate-90 text-sm text-[#9D9EB2] data-[state=closed]:cursor-pointer data-[state=open]:cursor-pointer">
            <IconChevronRight className="size-5 shrink-0 transition-transform duration-200" />
            <IconBook className="size-5 mr-1" />
            Search Query
          </AccordionTrigger>
          <AccordionContent className="text-sm transition-all data-[state=closed]:animate-accordion-up data-[state=open]:animate-accordion-down text-[#9D9EB2]">
            {String(args?.query_text)}
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </div>
  )
}
