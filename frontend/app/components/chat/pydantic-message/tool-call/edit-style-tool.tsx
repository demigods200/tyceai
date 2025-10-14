import { useEditorStore } from "@/hooks/use-editor-store"
import useMessageStream from "@/hooks/use-message-stream"
import { CssTypes, parse } from "@adobe/css-tools"
import { getAttributesFromExtensions } from "@tiptap/core"

import { editSupported } from "@/components/editor/tiptapExtension"
import type { CommonProps, ToolCallPart } from "../types"

type PosRules = { pos: number[]; attr: string; value: string }

export default function EditStyleTool(props: CommonProps & ToolCallPart) {
  const { args } = props
  const editor = useEditorStore(({ editor }) => editor)

  function cssSelectorToPos(selector: string | string[]) {
    if (Array.isArray(selector)) {
      selector = selector.join(", ")
    }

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
          tr.setNodeAttribute(p, rule.attr, rule.value)
        }
      }
      return true
    })
  }

  useMessageStream({
    ...props,
    onStreamEnd: parseCSS,
  })

  return (
    <div>
      <pre className="text-wrap">{args?.css?.replaceAll("\n", "\n\n")}</pre>
      <button onClick={parseCSS}>parse</button>
    </div>
  )
}
