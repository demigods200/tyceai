"use client"

import React, { useEffect, useState } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import * as Switch from "@radix-ui/react-switch"
import { IconFile, IconMessageBolt } from "@tabler/icons-react"

import IconMessageSparkle from "@/components/icons/IconMessageSparkle"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

const DisplaySwitch = React.forwardRef<
  React.ComponentRef<typeof Switch.Root>,
  React.ComponentPropsWithoutRef<typeof Switch.Root> & {
    mode: "chat" | "editor" | "both"
    setupSizes: (newMode: "chat" | "editor" | "both") => void
  }
>(({ className, mode = "chat", setupSizes, ...props }, ref) => {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [modeState, setModeState] = useState(mode)

  const setMode = (newMode: typeof mode) => {
    setModeState(newMode)
    setupSizes(newMode)
    const params = new URLSearchParams(searchParams.toString())
    params.set("mode", newMode)
    router.replace(pathname + "?" + params.toString())
  }

  useEffect(() => {
    setModeState(mode)
  }, [mode])

  return (
    <div id="display-switch" className={cn("flex gap-2 items-center max-w-min", className)}>
      <Switch.Root
        data-mode={modeState}
        checked={false}
        className={cn(
          "inline-flex h-8 gap-1 shrink-0 cursor-pointer items-center transition-colors disabled:cursor-not-allowed disabled:opacity-50 data-[state=unchecked]:bg-input relative p-1",
        )}
        {...props}
        ref={ref}>
        <Button
          asChild
          size="icon"
          variant="secondary"
          className={cn(
            "p-1 size-8 rounded-full bg-primary/10 text-primary z-10 cursor-pointer hover:bg-primary/10 transition-colors",
            ["both", "editor"].includes(modeState) && "text-white bg-primary hover:bg-primary",
          )}
          onClick={() => {
            if (modeState === "both") {
              setMode("editor")
            } else if (modeState === "chat") {
              setMode("both")
            }
          }}>
          <IconFile stroke={1.5} />
        </Button>
        <Switch.Thumb
          data-mode={modeState}
          className={cn(
            "block inset-y-0 w-7 rounded-full bg-primary transition-all absolute",
            modeState === "both" && "right-1 w-[calc(100%_-_8px)]",
            modeState === "chat" && "right-1 w-8",
            modeState === "editor" && "right-[calc(50%_+_2px)] w-8",
          )}
        />
        <Button
          size="icon"
          asChild
          variant="secondary"
          className={cn(
            "p-1 size-8 rounded-full bg-primary/10 text-primary z-10 cursor-pointer hover:bg-primary/10 transition-colors",
            ["both", "chat"].includes(modeState) && "text-white bg-primary hover:bg-primary",
          )}
          onClick={() => {
            if (modeState === "both") {
              setMode("chat")
            } else if (modeState === "editor") {
              setMode("both")
            }
          }}>
          <IconMessageSparkle strokeWidth={1.5} />
        </Button>
      </Switch.Root>
    </div>
  )
})

DisplaySwitch.displayName = "DisplaySwitch"

export default DisplaySwitch
