import { Loader } from "lucide-react"

import { cn } from "@/lib/stylingUtils" // Assuming you have this utility from shadcn/ui

export function Spinner({ className, ...props }) {
  return <Loader className={cn("animate-spin", className)} {...props} />
}
