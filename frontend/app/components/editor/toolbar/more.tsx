import { IconDotsVertical } from "@tabler/icons-react"

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Toggle } from "@/components/ui/toggle"
import { cn } from "@/lib/utils"

export default function More({ className, children }: React.ComponentProps<typeof PopoverContent>) {
  return (
    <Popover>
      <Toggle size="sm" value="more" aria-label="more menu" pressed={false} asChild>
        <PopoverTrigger asChild>
          <IconDotsVertical />
        </PopoverTrigger>
      </Toggle>
      <PopoverContent className={cn(className, "w-max p-1")} align="end">
        {children}
      </PopoverContent>
    </Popover>
  )
}
