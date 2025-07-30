import { Portal } from "@radix-ui/react-tooltip"
import { IconArrowForward, IconQuote } from "@tabler/icons-react"

import FileTypeIcon from "@/components/icons/file-type-icon"
import TyceIcon from "@/components/icons/tyce-icon"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import ChatMarkdown from "../chat-markdown"
import type { CommonProps, MessageMeta, UserPromptPart } from "./types"

type Props = CommonProps & UserPromptPart & MessageMeta

export default function UserPrompt({ isLoading, isLast, content, inline_context, document, attachments }: Props) {
  return (
    <div data-testid="user-message" data-type="user">
      <div className="flex flex-col p-4 my-4 bg-[#F6F6F8] ml-auto max-w-max rounded-2xl border-2 border-white">
        <ChatMarkdown>{content}</ChatMarkdown>
        {document && (
          <div className="flex items-center gap-2 flex-1 min-w-0 mt-2">
            <IconArrowForward className="size-4" />
            <span className="text-xs text-gray-700 truncate">{document.virtual_path.split("/").at(-1)}</span>
          </div>
        )}

        {inline_context && (
          <Tooltip>
            <TooltipTrigger>
              <div className="flex items-center gap-2 flex-1 min-w-0 mt-2">
                <IconQuote className="size-4" />
                <span className="text-xs text-gray-700 truncate">Quote</span>
              </div>
            </TooltipTrigger>
            <Portal>
              <TooltipContent className="max-w-xl">
                <div className="ProseMirror" dangerouslySetInnerHTML={{ __html: inline_context }} />
              </TooltipContent>
            </Portal>
          </Tooltip>
        )}

        {attachments && attachments.length > 0 && (
          <div className="w-full flex flex-wrap gap-2 mt-2">
            {attachments.map((file, index) => {
              const fileName = file.split("/").at(-1)!
              return (
                <div key={index} className="flex items-center justify-between w-[280px] rounded-lg">
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    <FileTypeIcon name={fileName} className="size-4" />
                    <span className="text-xs text-gray-700 truncate">{fileName}</span>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
      {isLoading && isLast && (
        <TyceIcon className="size-5 fill-white bg-primary p-1 rounded-full m-4 ml-6 animate-pulse" />
      )}
    </div>
  )
}
