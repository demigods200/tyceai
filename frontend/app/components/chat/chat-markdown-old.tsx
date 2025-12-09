import { useEditorStore } from "@/hooks/use-editor-store"
import useWorkspace from "@/hooks/use-workspace"
import { useWorkspaceStore } from "@/stores/workspace-store"
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"

import { cn } from "@/lib/utils"

export default function ChatMarkdown(props: React.ComponentProps<typeof ReactMarkdown>) {
  const { openTab } = useWorkspace()
  const setNodeHighlights = useEditorStore(({ setNodeHighlights }) => setNodeHighlights)

  const parseTyceUrl = (href: string): { id: string; nodeIds: string[] } => {
    const [baseUrl, queryString] = href.split("?")
    const pathParts = baseUrl.split("/")
    const id = pathParts[pathParts.length - 1] // tyce://doc/{id}

    const searchParams = new URLSearchParams(queryString || "")
    const nodeIdsParam = searchParams.get("node_ids")
    const nodeIds = nodeIdsParam ? nodeIdsParam.split(",") : []

    return { id, nodeIds }
  }

  const applyHighlights = (documentId: string, nodeIds: string[]) => {
    if (nodeIds.length > 0) {
      let interval = setInterval(() => {
        const { editor, documentStatus } = useEditorStore.getState()
        const { currentTab } = useWorkspaceStore.getState()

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
      className="prose text-black prose-li:marker:text-black prose-hr:my-4 prose-headings:mt-0 prose-headings:mb-2 [&_a]:text-primary [&_a]:hover:underline [&_pre]:text-wrap"
      components={{
        a: ({ node: _, href, children, ...aProps }) => {
          if (href && href.startsWith("tyce://doc/")) {
            const { id, nodeIds } = parseTyceUrl(href)

            return (
              <>
                {" "}
                <a
                  {...aProps}
                  href={href}
                  onClick={(e) => {
                    e.preventDefault()
                    if (id) {
                      try {
                        openTab({ documentId: id, mode: "editor" })
                        // applyHighlights(id, nodeIds)
                      } catch (error) {
                        console.error("Failed to open tab for document:", id, error)
                      }
                    } else {
                      console.error("No document ID found in link:", href)
                    }
                  }}
                  className={cn(
                    "inline-flex items-center px-1.5 py-0.5 rounded-md border border-gray-300 bg-gray-100 text-xs font-medium text-gray-800 hover:bg-gray-200 cursor-pointer",
                    (aProps as any).className,
                  )}>
                  {children}
                </a>
              </>
            )
          }
          if (href && href.startsWith("tyce://mention/")) {
            const { id } = parseTyceUrl(href)
            const path = children?.toString()
            const displayName = path?.split("/").pop()

            let isLongDocument = false
            try {
              const url = new URL(href.replace("tyce://", "https://"))
              isLongDocument = url.searchParams.get("isLongDocument") === "true"
            } catch {
              // Invalid URL, ignore
            }

            return (
              <a
                href={href}
                onClick={(e) => {
                  e.preventDefault()
                  openTab({ documentId: id, mode: "editor" })
                }}
                className={cn("mention !no-underline", (aProps as any).className)}
                aria-label={`Open ${displayName}`}
                data-id={id}
                data-label={displayName}
                data-path={path}
                data-is-long-document={isLongDocument ? "true" : undefined}
                rel="noopener">
                @{displayName}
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
