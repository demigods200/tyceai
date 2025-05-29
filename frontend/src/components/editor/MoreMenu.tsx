import { IconDotsVertical } from "@tabler/icons-react"

import { cn } from "@/lib/utils"
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover"
import { Toggle } from "../ui/toggle"

export default function MoreMenu({ className, children }) {
  return (
    <Popover>
      <Toggle value="more" aria-label="more menu" pressed={false} asChild>
        <PopoverTrigger asChild>
          <IconDotsVertical />
        </PopoverTrigger>
      </Toggle>
      <PopoverContent className={cn(className, "w-max")} align="end">
        {children}
      </PopoverContent>
    </Popover>
  )
}
