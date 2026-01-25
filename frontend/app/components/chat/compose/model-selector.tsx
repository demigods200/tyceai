import type React from "react"
import { useState } from "react"
import { Check } from "lucide-react"

import ClaudeIcon from "@/components/icons/claude"
import GeminiIcon from "@/components/icons/gemini"
import OpenAIIcon from "@/components/icons/openai"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"

interface Model {
  id: string
  name: string
  fullName: string
  description: string
  icon: React.ReactNode
  isBeta: boolean
}

const models: Model[] = [
  {
    id: "claude-sonnet-4-5-20250929",
    name: "Sonnet 4.5",
    fullName: "Claude Sonnet 4.5",
    description: "Smartest, but slower model, long context input",
    icon: <ClaudeIcon className="size-4" />,
    isBeta: false,
  },
  {
    id: "claude-haiku-4-5-20251001",
    name: "Haiku 4.5",
    fullName: "Claude Haiku 4.5",
    description: "Faster but simpler model for everyday use, short context input",
    icon: <ClaudeIcon className="size-4" />,
    isBeta: false,
  },
  {
    id: "gpt-5.1-2025-11-13",
    name: "GPT-5.1",
    fullName: "OpenAI GPT-5.1",
    description: "General model, balanced performance, short context input",
    icon: <OpenAIIcon className="size-4" />,
    isBeta: false,
  },
  {
    id: "gpt-4.1-2025-04-14",
    name: "GPT-4.1",
    fullName: "OpenAI GPT-4.1",
    description: "Reliable and cost-effective model, long context input",
    icon: <OpenAIIcon className="size-4" />,
    isBeta: false,
  },
  {
    id: "claude-opus-4-5-20251101",
    name: "Opus 4.5",
    fullName: "Claude Opus 4.5",
    description: "Most capable model for complex tasks, but slow",
    icon: <ClaudeIcon className="size-4" />,
    isBeta: true,
  },
  {
    id: "gemini-3-pro-preview",
    name: "Gemini 3 Pro",
    fullName: "Google Gemini 3 Pro",
    description: "Advanced reasoning with multimodal capabilities",
    icon: <GeminiIcon className="size-4" />,
    isBeta: true,
  },
  {
    id: "gemini-2.5-flash",
    name: "Gemini Flash",
    fullName: "Google Gemini 2.5 Flash",
    description: "Fast and efficient for quick tasks",
    icon: <GeminiIcon className="size-4" />,
    isBeta: true,
  },
]

type Props = {
  className?: string
  model: string
  setModel: (model: string) => void
}

export function ModelSelector({ className, model, setModel }: Props) {
  const [open, setOpen] = useState(false)

  const currentModel = models.find((m) => m.id === model) || models[0]
  const showBeta = import.meta.env.VITE_ENVIRONMENT !== "prod"

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        className={cn(
          "inline-flex items-center justify-center size-8 rounded-full bg-white border border-gray-200 hover:bg-gray-100 transition cursor-pointer active:scale-[0.97]",
          className,
        )}>
        <div className="flex-shrink-0">{currentModel.icon}</div>
      </PopoverTrigger>

      <PopoverContent className="p-1" align="end" onOpenAutoFocus={(e) => e.preventDefault()}>
        <TooltipProvider delayDuration={300}>
          {models.map(
            (m) =>
              (!m.isBeta || showBeta) && (
                <Tooltip key={m.id}>
                  <TooltipTrigger asChild>
                    <button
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
                  </TooltipTrigger>
                  <TooltipContent side="left">
                    <div className="text-sm">
                      <div className="font-medium">{m.fullName}</div>
                      <div className="text-gray-500">{m.description}</div>
                    </div>
                  </TooltipContent>
                </Tooltip>
              ),
          )}
        </TooltipProvider>
      </PopoverContent>
    </Popover>
  )
}
