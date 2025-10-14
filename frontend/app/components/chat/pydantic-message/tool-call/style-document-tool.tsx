import { useEditorStore } from "@/hooks/use-editor-store"
import useMessageStream from "@/hooks/use-message-stream"
import { CssTypes, parse } from "@adobe/css-tools"
import { IconColorSwatch, IconLoader2 } from "@tabler/icons-react"
import { getAttributesFromExtensions } from "@tiptap/core"

import { editSupported } from "@/components/editor/tiptapExtension"
import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import type { CommonProps, ToolCallPart } from "../types"

type PosRules = { pos: number[]; attr: string; value: string }

type StyleDocumentArgs = {
  document_id: string | null
  document_path: string | null
  css: string
}

export default function StyleDocumentTool(props: CommonProps & ToolCallPart<StyleDocumentArgs>) {
  const { args, isLast, isLoading } = props
  const editor = useEditorStore(({ editor }) => editor)

  function cssSelectorToPos(selector: string | string[]) {
    if (Array.isArray(selector)) {
      selector = selector.join(", ")
    }

    // fix id selector see: https://developer.mozilla.org/en-US/docs/Web/API/Element/querySelector#selectors
    selector = selector.replaceAll(/#(.{8})/g, (_, val) => "#" + CSS.escape(val))

    const elements = editor?.view.dom.querySelectorAll(selector)
    if (!editor || !elements?.length) {
      return []
    }

    return Array.from(elements).map((ele) => editor.view.posAtDOM(ele, 0) - 1)
  }

  function parseCSS() {
    if (!editor || !args?.css) {
      return
    }

    const ast = parse(args.css)
    const rules: Array<PosRules> = []
    const entries = getAttributesFromExtensions(editSupported)

    for (const rule of ast.stylesheet.rules) {
      if (rule.type !== CssTypes.rule) {
        continue
      }
      const pos = cssSelectorToPos(rule.selectors).filter((x) => x !== undefined)
      for (const decl of rule.declarations) {
        if (decl.type !== CssTypes.declaration) {
          continue
        }

        // create dummy html element
        const dummyElement = document.createElement("div")
        // assign styles
        dummyElement.style = `${decl.property}: ${decl.value}`
        // try to parse it using extension attributes
        // this will return which attr matches the style
        const ext = entries.find((ext) => ext.attribute.parseHTML?.(dummyElement))

        if (!ext) {
          continue
        }

        rules.push({
          pos,
          attr: ext.name,
          value: ext.attribute.parseHTML?.(dummyElement),
        })
      }
    }

    editor.commands.command(({ tr }) => {
      for (const rule of rules) {
        for (const p of rule.pos) {
          const node = editor.state.doc.nodeAt(p)
          if (node?.isText) {
            // skip text nodes for now. we need to set marks on them later
          } else {
            tr.setNodeAttribute(p, rule.attr, rule.value)
          }
        }
      }
      return true
    })
  }

  useMessageStream({
    ...props,
    onStreamEnd: parseCSS,
  })

  const suffix = isLoading && isLast ? "ing" : "ed"
  const document_id = args?.document_id
  const fileName = args?.document_path?.split("/").at(-1)

  return (
    <div className="flex gap-2 items-center text-gray-700 my-1">
      <IconColorSwatch className="size-4" />
      <span className="inline-flex items-center gap-1 text-sm truncate">
        {document_id ? `Styl${suffix} ${fileName}` : `Styl${suffix} New Document`}
        {isLoading && isLast && <IconLoader2 className="inline size-4 animate-spin" />}
      </span>
    </div>
  )
}
