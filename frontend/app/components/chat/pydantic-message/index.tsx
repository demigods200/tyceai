import { memo } from "react"

import TyceIcon from "@/components/icons/tyce-icon"
// import { Shimmer } from "@/components/ui/shimmer"
import { cn } from "@/lib/utils"
import Markdown from "../chat-markdown"
import ErrorPart from "./error-part"
import TextPart from "./text-part"
import ThinkingPart from "./thinking"
import ToolCallPart from "./tool-call"
import ToolReturnPart from "./tool-return"
import type { CommonProps, ModelMessage } from "./types"
// import RetryPrompt from "./retry-prompt";
import UserPrompt from "./user-prompt"

type Props = CommonProps & ModelMessage & { parentMessage: ModelMessage }

function PydanticMessage({ isLast, isLoading, ...props }: Props) {
  return (
    <div className={cn(isLast && "min-h-[calc(100dvh_-_220px)]")}>
      {props.kind === "request"
        ? props.parts?.map((part, idx) => {
            const isLastPart = idx === props.parts.length - 1
            const key = `${props.id}-${idx}`
            switch (part.part_kind) {
              case "system-prompt":
                return <Markdown key={key}>{part.content as string}</Markdown>
              case "user-prompt":
                return <UserPrompt key={key} {...part} {...props} isLast={isLast && isLastPart} isLoading={isLoading} />
              case "tool-return":
                return (
                  <ToolReturnPart
                    key={key}
                    {...part}
                    isLast={isLast && isLastPart}
                    isLoading={isLoading}
                    parentMessage={props}
                  />
                )
              case "error":
                return <ErrorPart key={key} {...part} />
              // case "retry-prompt":
              //   return <RetryPrompt key={idx} {...part} />;
            }
          })
        : props.parts?.map((part, idx) => {
            const isLastPart = idx === props.parts.length - 1
            const key = `${props.id}-${idx}`
            switch (part.part_kind) {
              case "text":
                return (
                  <TextPart
                    key={key}
                    {...part}
                    isLast={isLast && isLastPart}
                    isLoading={isLoading}
                    parentMessage={props.parentMessage}
                  />
                )
              case "tool-call":
                return (
                  <ToolCallPart
                    key={key}
                    {...part}
                    isLast={isLast && isLastPart}
                    isLoading={isLoading}
                    parentMessage={props.parentMessage}
                  />
                )
              case "thinking":
                return <ThinkingPart key={key} {...part} isLast={isLast && isLastPart} isLoading={isLoading} />
            }
          })}
      {isLoading && isLast && (
        <TyceIcon className="size-5 fill-white bg-primary p-1 rounded-full my-4 mt-3.5 mx-5.5 animate-pulse" />
      )}
    </div>
  )
}

export default memo(PydanticMessage)
