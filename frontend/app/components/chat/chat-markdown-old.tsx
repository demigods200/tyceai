import { useEditorStore } from "@/hooks/use-editor-store"
import useTabs from "@/hooks/use-tabs"
import { useTabStore } from "@/stores/tab-store"
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"

import { cn } from "@/lib/utils"

export default function ChatMarkdown(props: React.ComponentProps<typeof ReactMarkdown>) {
  const { openOrSwitchTab } = useTabs()
  const setNodeHighlights = useEditorStore(({ setNodeHighlights }) => setNodeHighlights)

  const applyHighlights = (documentId: string, nodeIds: string[]) => {
    if (nodeIds.length > 0) {
      let interval = setInterval(() => {
        const { editor, documentStatus } = useEditorStore.getState()
        const { currentTab } = useTabStore.getState()

        const isCorrectTab = currentTab?.documentId === documentId

        if (!editor || !isCorrectTab || documentStatus?.status !== "loaded") {
          return // Keep waiting as document not yet loaded
        }

        // All conditions met - apply highlights and cleanup
        clearInterval(interval)
        setNodeHighlights(nodeIds)
        editor.view.dispatch(editor.state.tr)

        const firstNodeId = nodeIds[0]
        // Use a small delay to ensure highlights are rendered
        setTimeout(() => {
          const dom = document.getElementById(firstNodeId)
          if (dom) {
            dom.scrollIntoView({ behavior: "smooth", block: "start" })
            dom.focus()
          }
        }, 50)
      }, 10)
    }
  }

  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      // Preserve custom tyce:// links so href is not stripped
      // react-markdown v10: urlTransform lets us keep non-HTTP schemes
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      urlTransform={((url: string) => url) as any}
      className="prose text-black prose-li:marker:text-black prose-hr:my-4 prose-headings:mt-0 prose-headings:mb-2 [&_a]:text-primary [&_a]:hover:underline"
      components={{
        a: ({ node: _, href, children, ...aProps }) => {
          if (href && href.startsWith("tyce://doc/")) {
            const url = new URL(href)
            const id = url.pathname.split("/").at(1)
            const nodeIdsParam = url.searchParams.get("node_ids")
            const nodeIds = nodeIdsParam ? nodeIdsParam.split(",") : []

            return (
              <a
                {...aProps}
                href={href}
                onClick={(e) => {
                  e.preventDefault()
                  if (id) {
                    openOrSwitchTab(id)
                    // applyHighlights(id, nodeIds)
                  }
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
