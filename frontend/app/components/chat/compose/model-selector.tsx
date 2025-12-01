import type React from "react"
import { useState } from "react"
import { Check } from "lucide-react"

import ClaudeIcon from "@/components/icons/claude"
import GeminiIcon from "@/components/icons/gemini"
import OpenAIIcon from "@/components/icons/openai"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { cn } from "@/lib/utils"

interface Model {
  id: string
  name: string
  icon: React.ReactNode
  isBeta: boolean
}

const models: Model[] = [
  {
    id: "gpt-5.1-2025-11-13",
    name: "GPT-5.1",
    icon: <OpenAIIcon className="size-4" />,
    isBeta: false,
  },
  {
    id: "gpt-4.1-2025-04-14",
    name: "GPT-4.1",
    icon: <OpenAIIcon className="size-4" />,
    isBeta: false,
  },
  {
    id: "claude-sonnet-4-5-20250929",
    name: "Sonnet 4.5",
    icon: <ClaudeIcon className="size-4" />,
    isBeta: true,
  },
  {
    id: "claude-haiku-4-5-20251001",
    name: "Haiku 4.5",
    icon: <ClaudeIcon className="size-4" />,
    isBeta: true,
  },
  {
    id: "claude-opus-4-5-20251101",
    name: "Opus 4.5",
    icon: <ClaudeIcon className="size-4" />,
    isBeta: true,
  },
  {
    id: "gemini-3-pro-preview",
    name: "Gemini 3 Pro",
    icon: <GeminiIcon className="size-4" />,
    isBeta: true,
  },
  {
    id: "gemini-flash-latest",
    name: "Gemini Flash",
    icon: <GeminiIcon className="size-4" />,
    isBeta: true,
  },
]

type Props = {
  className?: string
  model: string
  setModel: React.Dispatch<React.SetStateAction<string>>
}

export function ModelSelector({ className, model, setModel }: Props) {
  const [open, setOpen] = useState(false)

  const currentModel = models.find((m) => m.id === model) || models[0]
  const showBeta = import.meta.env.DEV

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        className={cn(
          "inline-flex items-center gap-1.5 px-2 py-1 rounded-full bg-white border border-gray-200 hover:bg-gray-100 transition text-left text-sm cursor-pointer active:scale-[0.97]",
          className,
        )}>
        <div className="flex-shrink-0">{currentModel.icon}</div>
        <span className="font-medium text-gray-900 text-sm text-nowrap">{currentModel.name}</span>
      </PopoverTrigger>

      <PopoverContent className="p-1" align="end">
        {models.map(
          (m) =>
            (!m.isBeta || showBeta) && (
              <button
                key={m.id}
                onClick={() => {
                  setModel(m.id)
                  setOpen(false)
                }}
                className="w-full px-2 py-1 flex items-center gap-2.5 hover:bg-gray-100 transition rounded-md cursor-pointer active:scale-[0.97]">
                <div className="flex-shrink-0">{m.icon}</div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm">{m.name}</span>
                    {m.isBeta && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-xs bg-primary/10 text-primary">
                        Beta
                      </span>
                    )}
                  </div>
                </div>

                {model === m.id && (
                  <div className="flex-shrink-0 text-gray-900">
                    <Check className="size-4" />
                  </div>
                )}
              </button>
            ),
        )}
      </PopoverContent>
    </Popover>
  )
}
