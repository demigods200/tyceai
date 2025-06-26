"use client"

import { IconFileDescriptionFilled, IconTemplate } from "@tabler/icons-react"

import { cn } from "@/lib/utils"
import useTabs from "@/hooks/use-tabs"
import Link from "next/link"

export default function Features() {
  const { openTab } = useTabs()

  const features = [
    {
      title: "Draft a document",
      description: "Create a document from scratch",
      icon: IconFileDescriptionFilled,
      onClick: () => openTab(undefined),
      enabled: true,
    },
    {
      title: "Generate from template",
      description: "Begin with a ready-made template.",
      icon: IconTemplate,
      onClick: () => {},
      enabled: false,
    },
  ]

  return (
    <div className="mb-32 grid grid-cols-1 gap-6 md:grid-cols-2 w-4/5 mx-auto">
      {features.map((feature) => (
        <button
          onClick={feature.onClick}
          key={feature.title}
          className={cn(
            "relative flex flex-col items-center rounded-lg border border-[#f2f2f2] p-8 shadow-sm transition-all ",
            feature.enabled
              ? "cursor-pointer bg-gradient-to-l from-white to-[#FCFCFD] hover:shadow-md"
              : "bg-[#f5f5f5]",
          )}>
          {!feature.enabled && (
            <>
              <div className="absolute right-0 top-0 rounded-bl-xl rounded-tr-lg bg-[#e7ddff] px-3 py-1 text-xs font-semibold text-[#7746e8]">
                Coming Soon
              </div>
              <div className="absolute inset-0 bg-gray-200/10"></div>
            </>
          )}
          <feature.icon
            className={cn("size-24 mb-6", feature.enabled ? "text-white drop-shadow-md" : "text-[#d6d6d6]")}
          />
          <h2 className={cn("mb-1 text-base font-semibold", feature.enabled ? "text-[#08091b]" : "text-[#9e9fb1]")}>
            {feature.title}
          </h2>
          <p className="text-center text-sm text-[#9d9eb2]">{feature.description}</p>
        </button>
      ))}
    </div>
  )
}
