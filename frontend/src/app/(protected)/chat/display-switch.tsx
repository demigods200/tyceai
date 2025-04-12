"use client"

import React from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import * as Switch from "@radix-ui/react-switch"
import { IconFile, IconMessageBolt } from "@tabler/icons-react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

const DisplaySwitch = React.forwardRef<
  React.ComponentRef<typeof Switch.Root>,
  React.ComponentPropsWithoutRef<typeof Switch.Root> & { mode: "chat" | "editor" | "both" }
>(({ className, mode = "chat", ...props }, ref) => {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const setMode = (newMode: typeof mode) => {
    const params = new URLSearchParams(searchParams.toString())
    params.set("mode", newMode)
    router.replace(pathname + "?" + params.toString())
  }

  return (
    <div className={cn("flex gap-2 items-center max-w-min", className)}>
      <Button
        size="icon"
        variant="secondary"
        className={cn("size-6 rounded-full", ["editor", "both"].includes(mode) && "bg-primary/10 [&_svg]:text-primary")}
        onClick={() => setMode("editor")}>
        <IconFile />
      </Button>
      <Switch.Root
        data-mode={mode}
        checked={false}
        onClick={() => setMode("both")}
        className={cn(
          "inline-flex h-6 w-12 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50 bg-primary data-[state=unchecked]:bg-input",
        )}
        {...props}
        ref={ref}>
        <Switch.Thumb
          data-mode={mode}
          className={cn(
            " pointer-events-none block h-4 w-4 rounded-full border bg-white shadow-lg ring-0 transition-transform data-[mode=chat]:translate-x-7 data-[mode=both]:translate-x-3.5 data-[mode=editor]:translate-x-0",
          )}
        />
      </Switch.Root>
      <Button
        size="icon"
        variant="secondary"
        className={cn("size-6 rounded-full", ["chat", "both"].includes(mode) && "bg-primary/10 [&_svg]:text-primary")}
        onClick={() => setMode("chat")}>
        <IconMessageBolt />
      </Button>
    </div>
  )
})

DisplaySwitch.displayName = "DisplaySwitch"

export default DisplaySwitch
