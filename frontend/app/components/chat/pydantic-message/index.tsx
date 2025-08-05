import TyceIcon from "@/components/icons/tyce-icon"
import Markdown from "../chat-markdown"
import ErrorPart from "./error-part"
import TextPart from "./text-part"
import ToolCallPart from "./tool-call"
import ToolReturnPart from "./tool-return"
import type { CommonProps, ModelMessage } from "./types"
// import RetryPrompt from "./retry-prompt";
import UserPrompt from "./user-prompt"

type Props = CommonProps & ModelMessage

export default function PydanticMessage({ isLast, isLoading, ...props }: Props) {
  return (
    <>
      {props.kind === "request"
        ? props.parts?.map((part, idx) => {
            const isLastPart = idx === props.parts.length - 1
            switch (part.part_kind) {
              case "system-prompt":
                return <Markdown key={idx}>{part.content as string}</Markdown>
              case "user-prompt":
                return <UserPrompt key={idx} {...part} {...props} isLast={isLast && isLastPart} isLoading={isLoading} />
              case "tool-return":
                return <ToolReturnPart key={idx} {...part} isLast={isLast && isLastPart} isLoading={isLoading} />
              case "error":
                return <ErrorPart {...part} />
              // case "retry-prompt":
              //   return <RetryPrompt key={idx} {...part} />;
            }
          })
        : props.parts?.map((part, idx) => {
            const isLastPart = idx === props.parts.length - 1
            switch (part.part_kind) {
              case "text":
                return <TextPart key={idx} {...part} isLast={isLast && isLastPart} isLoading={isLoading} />
              case "tool-call":
                return <ToolCallPart key={idx} {...part} isLast={isLast && isLastPart} isLoading={isLoading} />
            }
          })}
      {isLoading && isLast && (
        <TyceIcon className="size-5 fill-white bg-primary p-1 rounded-full my-4 mt-3.5 mx-5.5 animate-pulse" />
      )}
    </>
  )
}
