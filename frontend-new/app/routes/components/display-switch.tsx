"use client"

import React from "react"
import * as Switch from "@radix-ui/react-switch"
import { IconFile } from "@tabler/icons-react"
import { useSearchParams } from "react-router"

import IconMessageSparkle from "@/components/icons/IconMessageSparkle"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

const DisplaySwitch = React.forwardRef<
  React.ComponentRef<typeof Switch.Root>,
  React.ComponentPropsWithoutRef<typeof Switch.Root> & {
    setupSizes: (newMode: "chat" | "editor" | "both") => void
  }
>(({ className, setupSizes, ...props }, ref) => {
  const [searchParams, setSearchParams] = useSearchParams()
  const mode = (searchParams.get("mode") as "chat" | "editor" | "both") ?? "both"

  const setMode = (newMode: typeof mode) => {
    setSearchParams((params) => {
      params.set("mode", newMode)
      return params
    })
    setupSizes(newMode)
  }

  return (
    <Switch.Root
      data-mode={mode}
      checked={false}
      className={cn(
        "inline-flex cursor-pointer items-center transition-colors disabled:cursor-not-allowed disabled:opacity-50 data-[state=unchecked]:bg-input relative focus-visible:outline-0",
        className,
      )}
      {...props}
      ref={ref}>
      <Button
        asChild
        size="icon"
        variant="secondary"
        className={cn(
          "p-2 size-10 rounded-none bg-transparent text-primary z-10 cursor-pointer hover:bg-primary/10 transition-colors border-b border-b-gray-200",
          ["both", "editor"].includes(mode) && "text-white bg-primary hover:bg-primary",
        )}
        onClick={() => {
          if (mode === "both") {
            setMode("editor")
          } else if (mode === "chat") {
            setMode("both")
          }
        }}>
        <IconFile stroke={1.5} />
      </Button>
      <Switch.Thumb
        data-mode={mode}
        className={cn(
          "block inset-y-0 w-7 rounded-none bg-primary transition-all absolute",
          mode === "both" && "right-1 w-[calc(100%_-_8px)]",
          mode === "chat" && "right-1 w-8",
          mode === "editor" && "right-[calc(50%_+_2px)] w-8",
        )}
      />
      <Button
        size="icon"
        asChild
        variant="secondary"
        className={cn(
          "p-2 size-10 rounded-none bg-transparent text-primary z-10 cursor-pointer hover:bg-primary/10 transition-colors border-b border-b-gray-200",
          ["both", "chat"].includes(mode) && "text-white bg-primary hover:bg-primary",
        )}
        onClick={() => {
          if (mode === "both") {
            setMode("chat")
          } else if (mode === "editor") {
            setMode("both")
          }
        }}>
        <IconMessageSparkle strokeWidth={1.5} />
      </Button>
    </Switch.Root>
  )
})

DisplaySwitch.displayName = "DisplaySwitch"

export default DisplaySwitch
