import { IconLoader2 } from "@tabler/icons-react"

import { cn } from "@/lib/utils" // Assuming you have this utility from shadcn/ui

export function Spinner({ className, ...props }) {
  return <IconLoader2 className={cn("animate-spin", className)} {...props} />
}
