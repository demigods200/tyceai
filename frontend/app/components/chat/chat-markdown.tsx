import useWorkspace from "@/hooks/use-workspace"
import { Streamdown } from "streamdown"

import { cn } from "@/lib/utils"

export default function ChatMarkdown(props: React.ComponentProps<typeof Streamdown>) {
  const { openTab } = useWorkspace()

  return (
    <Streamdown
      components={{
        a: ({ node: _, href, children, ...aProps }) => {
          if (href && href.startsWith("tyce://doc/")) {
            const id = href.replace("tyce://doc/", "")
            return (
              <a
                {...aProps}
                href={href}
                onClick={(e) => {
                  e.preventDefault()
                  if (id) openTab({ documentId: id })
                }}
                className={cn(
                  "inline-flex items-center px-1.5 py-0.5 rounded-md border border-gray-300 bg-gray-100 text-xs font-medium text-gray-800 hover:bg-gray-200 cursor-pointer",
                  (aProps as any).className,
                )}>
                {children}
              </a>
            )
          }
          return (
            <a {...aProps} href={href}>
              {children}
            </a>
          )
        },
      }}
      {...props}
    />
  )
}
