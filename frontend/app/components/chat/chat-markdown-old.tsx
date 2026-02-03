import { useMemo } from "react"
import { useEditorStore } from "@/hooks/use-editor-store"
import useWorkspace from "@/hooks/use-workspace"
import { useWorkspaceStore } from "@/stores/workspace-store"
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"

import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"

export default function ChatMarkdown(props: React.ComponentProps<typeof ReactMarkdown>) {
  const { openTab } = useWorkspace()
  const setNodeHighlights = useEditorStore(({ setNodeHighlights }) => setNodeHighlights)

  // Hide incomplete tyce:// links while streaming (links that haven't closed with ")")
  const processedChildren = useMemo(() => {
    if (typeof props.children !== "string") return props.children
    // Remove incomplete tyce://doc/ links at the end of the string (still being generated)
    // Matches: [n](tyce://doc/... without closing )
    return props.children.replace(/\s*\[\d+\]\(tyce:\/\/doc\/[^)]*$/g, "")
  }, [props.children])

  const parseTyceUrl = (
    href: string,
  ): { id: string; chunkIndex: number | null; nodeIds: string[]; name: string | null } => {
    // Replace tyce:// with https:// to make it parseable by URL API
    const url = new URL(href)
    const pathParts = url.pathname.split("/").filter(Boolean)
    // pathname: /<id>/<chunk_index> => ["<id>", "<chunk_index>"]
    const id = pathParts[0]

    const nodeIds: string[] = [] // TODO: for citation highlights
    const name = url.searchParams.get("name")
    const chunkIndexStr = url.searchParams.get("chunk")
    const chunkIndex = chunkIndexStr ? parseInt(chunkIndexStr, 10) : null
    return { id, chunkIndex, nodeIds, name }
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
      className="prose text-black prose-li:marker:text-black prose-hr:my-4 prose-headings:mt-0 prose-headings:mb-2 [&_a]:text-primary [&_a]:hover:underline [&_pre]:text-wrap [&_:is(th,td)]:min-w-40 [&_table]:block [&_table]:overflow-x-auto [&_table]:max-w-[100cqi]"
      components={{
        a: ({ node: _, href, children, ...aProps }) => {
          if (href && href.startsWith("tyce://doc/")) {
            const { id, chunkIndex, name } = parseTyceUrl(href)
            const decodedName = name ? decodeURIComponent(name) : undefined
            const isPDF = decodedName?.endsWith(".pdf")
            const includeChunk = isPDF && chunkIndex !== null && !isNaN(chunkIndex)

            const anchor = (
              <a
                {...aProps}
                href={href}
                onClick={(e) => {
                  e.preventDefault()
                  if (id) {
                    try {
                      openTab({
                        documentId: id,
                        mode: "editor",
                        chunk: includeChunk ? chunkIndex + 1 : undefined,
                      })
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
            )
            const tooltipText = decodedName && includeChunk ? `${decodedName} (Page ${chunkIndex + 1})` : decodedName

            if (tooltipText) {
              return (
                <>
                  {" "}
                  <TooltipProvider delayDuration={0}>
                    <Tooltip>
                      <TooltipTrigger asChild>{anchor}</TooltipTrigger>
                      <TooltipContent className="bg-gray-900 text-white border-0 text-xs">{tooltipText}</TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                </>
              )
            }

            return <> {anchor}</>
          }
          if (href && href.startsWith("tyce://mention/")) {
            const { id } = parseTyceUrl(href)
            const path = children?.toString()
            const displayName = path?.split("/").filter(Boolean).pop()

            let isLongDocument = false
            let isFolder = false
            try {
              const url = new URL(href.replace("tyce://", "https://"))
              isLongDocument = url.searchParams.get("isLongDocument") === "true"
              isFolder = url.searchParams.get("isFolder") === "true"
            } catch {
              // Invalid URL, ignore
            }

            // Folder mentions are not clickable but use <a> for consistent copy-paste behavior
            if (isFolder) {
              return (
                <a
                  href={href}
                  onClick={(e) => e.preventDefault()}
                  className={cn("mention !no-underline cursor-default", (aProps as any).className)}
                  aria-label={displayName}
                  data-type="mention"
                  data-id={id}
                  data-label={displayName}
                  data-path={path}
                  data-is-folder="true"
                  rel="noopener">
                  @{displayName}
                </a>
              )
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
      children={processedChildren}
    />
  )
}
