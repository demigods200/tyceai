import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@radix-ui/react-accordion"
import { IconBook, IconChevronRight } from "@tabler/icons-react"

import { getDriveName } from "@/lib/constants"
import { cn } from "@/lib/utils"
import { Tooltip, TooltipContent, TooltipTrigger } from "../../../ui/tooltip"
import type { CommonProps, ToolCallPart } from "../types"

function formatPath(path: string): string {
  const parts = path.split("/").filter(Boolean)
  if (parts.length > 0) {
    parts[0] = getDriveName(parts[0])
  }
  return parts.join(" / ") || "All"
}

export default function SearchToolCall({ isLast, args, tool_name }: CommonProps & ToolCallPart) {
  const search_filters = (args?.paths?.split("|%TYCE%|") ?? []).filter(Boolean)
  return (
    <div
      data-testid="knowledge-tool-message"
      className={cn(
        "flex items-start gap-4 w-full px-4 pb-0 mt-3 bg-white backdrop-blur-sm",
        isLast && "min-h-[calc(100dvh_-_300px)]",
      )}>
      <Accordion type="single" collapsible>
        <AccordionItem value={tool_name} className="border-b-0">
          <AccordionTrigger className="flex items-center justify-between transition-all font-semibold [&[data-state=open]>svg:first-child]:rotate-90 text-sm text-gray-500 data-[state=closed]:cursor-pointer data-[state=open]:cursor-pointer">
            <IconChevronRight className="size-5 shrink-0 transition-transform duration-200" />
            <IconBook className="size-5 mr-1" />
            {search_filters.length <= 1 ? (
              <span>Searching in {formatPath(search_filters[0] || "")}</span>
            ) : (
              <Tooltip>
                <TooltipTrigger asChild>
                  <span className="underline underline-offset-2 decoration-dotted cursor-help">
                    Searching in {search_filters.length} folders
                  </span>
                </TooltipTrigger>
                <TooltipContent className="max-w-md">
                  <ul className="text-sm space-y-0.5">
                    {search_filters.map((path: string, index: number) => (
                      <li key={index} className="text-xs text-gray-600 flex gap-1.5">
                        <span className="text-gray-400">•</span>
                        {formatPath(path)}
                      </li>
                    ))}
                  </ul>
                </TooltipContent>
              </Tooltip>
            )}
          </AccordionTrigger>
          <AccordionContent className="mt-1 text-sm transition-opacity data-[state=closed]:animate-accordion-up data-[state=closed]:opacity-0 data-[state=open]:animate-accordion-down data-[state=open]:opacity-100 text-gray-500">
            {args?.queries?.map((query: string, index: number) => (
              <div key={index}>{query}</div>
            ))}
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </div>
  )
}
