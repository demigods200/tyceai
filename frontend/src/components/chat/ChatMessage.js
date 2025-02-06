import Image from "next/image"

import { cn } from "@/lib/utils"

export function ChatMessage({ message, index, attachedFiles, renderMessage }) {
  return (
    <div className="flex items-start gap-3">
      <Image
        src={message.role === "user" ? "/profile-photo.jpeg" : "/tyce-logo.svg"}
        alt={`${message.role} avatar`}
        width={32}
        height={32}
        className="rounded-full flex-shrink-0"
      />
      <div
        className={cn(
          "rounded-lg px-4 py-4",
          "bg-gray-100 dark:bg-gray-800",
          "break-words",
          "inline-block max-w-full prose dark:prose-invert prose-sm",
          {
            "bg-green-100 dark:bg-green-800": message.role === "tool",
          },
        )}>
        {renderMessage(message)}
        {index === 0 && attachedFiles.length > 0 && (
          <div className="mt-4 space-y-2 bg-gray-200 rounded-lg p-2">
            {attachedFiles.map((file, fileIndex) => (
              <div key={fileIndex} className="flex items-center space-x-2">
                <Image src="/attachment.svg" alt="Document" width={16} height={16} className="my-2" />
                <span className="text-sm text-gray-700">{file.name}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
