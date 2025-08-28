import { IconBrain, IconChevronRight, IconLoader2 } from "@tabler/icons-react"

import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { cn } from "@/lib/utils"
import type { CommonProps, ThinkingPart as ThinkingPartProps } from "../types"

export default function ThinkingPart(props: CommonProps & ThinkingPartProps) {
  const { isLast, isLoading, content } = props
  if (!content) return <></>

  return (
    <div
      data-testid="thinking-part"
      className={cn(
        "flex items-start gap-4 w-full px-4 pb-0 bg-white backdrop-blur-sm",
        isLast && "min-h-[calc(100dvh_-_300px)]",
      )}>
      <Accordion type="single" collapsible defaultValue={isLast && isLoading ? "thinking" : undefined}>
        <AccordionItem value="thinking" className="border-b-0">
          <AccordionTrigger
            className={cn(
              "flex items-start justify-start mt-3 p-0 transition-all font-normal text-sm text-gray-500",
              "data-[state=closed]:cursor-pointer data-[state=open]:cursor-pointer",
              "[&[data-state=open]>svg:first-child]:rotate-90",
              // hide the default chevron Radix inserts
              "[&>*:last-child]:hidden",
            )}>
            <IconChevronRight className="size-5 shrink-0 transition-transform duration-200" />
            {isLast && isLoading ? (
              <IconLoader2 className="size-5 mr-1 animate-spin" />
            ) : (
              <IconBrain className="size-5 mr-1" />
            )}
            <span>Thinking</span>
          </AccordionTrigger>

          <AccordionContent
            className={cn(
              "text-sm text-gray-600 transition-opacity",
              "data-[state=closed]:animate-accordion-up data-[state=closed]:opacity-0",
              "data-[state=open]:animate-accordion-down data-[state=open]:opacity-100",
            )}>
            <div className="rounded-md border bg-[#F6F7F8] p-2 mt-1">
              <pre className="font-mono text-xs leading-5 whitespace-pre-wrap break-words max-h-60 overflow-auto">
                {content}
              </pre>
            </div>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </div>
  )
}
