"use client"

import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"
import { visit } from "unist-util-visit"

import { cn } from "@/lib/utils"
import SourcePreview from "./SourcePreview"

/**
 * Add prefix to footnote id. So when you load multiple markdown in a page it doesn't conflict
 *
 * @returns
 *   Transform.
 */
function footnotePlugin() {
  const uuid = "-" + crypto.randomUUID().slice(0, 5)

  /**
   * @param {import('react-markdown/lib').Root} tree
   * @return {undefined}
   */
  return function (tree) {
    visit(tree, "element", function (node) {
      if (node.tagName === "a") {
        if (node.properties.dataFootnoteRef) {
          node.properties.href += uuid
          node.properties.id += uuid
        }

        if (node.properties.dataFootnoteBackref !== undefined) {
          node.properties.href += uuid
        }
      }
      if (node.tagName === "li") {
        if (node.properties.id?.indexOf("-fn-") > 0) {
          node.properties.id += uuid
        }
      }
    })
  }
}

export default function ChatMarkdown(props) {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      rehypePlugins={[footnotePlugin]}
      className="prose"
      components={{
        li: ({ node, ...props }) => (
          <li {...props} className={cn(props.className, "target:bg-blue-200 rounded-md scroll-my-80")}>
            {props.id?.indexOf("-fn-") > 0 ? (
              <SourcePreview>{props.children.flatMap((child) => child.props?.children)}</SourcePreview>
            ) : (
              props.children
            )}
          </li>
        ),
        ol: ({ node, ...props }) => <ol {...props} className={cn(props.className, "list-outside")} />,
        ul: ({ node, ...props }) => <ul {...props} />,
        p: ({ node, ...props }) => (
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
