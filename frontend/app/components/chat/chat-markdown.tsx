import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"

import { cn } from "@/lib/utils"

export default function ChatMarkdown(props: React.ComponentProps<typeof ReactMarkdown>) {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      className="prose text-black prose-li:marker:text-black prose-hr:my-4 prose-headings:mt-0 prose-headings:mb-2 [&_a]:text-primary [&_a]:hover:underline"
      components={{
        ol: ({ node: _, ...props }) => <ol {...props} className={cn(props.className, "list-outside")} />,
        p: ({ node: _, ...props }) => (
          <p
            {...props}
            className={cn(
              props.className,
              "not-prose has-[a:target]:bg-blue-200 [&_a[data-footnote-ref]]:scroll-my-80",
            )}
          />
        ),
      }}
      {...props}
    />
  )
}
