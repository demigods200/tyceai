import { IconDotsVertical } from "@tabler/icons-react"

import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover"
import { Toggle } from "../ui/toggle"
import { cn } from "@/lib/utils"

export default function MoreMenu({ className, children }) {
  return (
    <Popover >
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
