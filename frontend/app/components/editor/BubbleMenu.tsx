import { useCurrentEditor } from "@tiptap/react"
import { BubbleMenu as TiptapBubbleMenu } from "@tiptap/react/menus"
import { getMatchHighlights } from "prosemirror-search"
import { useNavigate, useSearchParams } from "react-router"

import IconMessageSparkle from "@/components/icons/IconMessageSparkle"
import { Button } from "@/components/ui/button"
import { ptToPixels } from "@/lib/docx/utils"
import { getSelectedHTML } from "@/lib/tiptap"

export default function BubbleMenu() {
  const { editor } = useCurrentEditor()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()

  if (!editor) {
    return null
  }

  return (
    <TiptapBubbleMenu
      editor={editor}
      options={{
        offset: () => {
          const { $to } = editor.state.selection
          if ($to.parentOffset === 0) {
            // if only node's starting boundary is selected then we need to use node's beforeSpacing(marginTop)
            // as offset so bubble menu is nearby actually selected node
            const y = ptToPixels($to.node().attrs.beforeSpacing ?? 0) + 10
            return 10 - y
          }
          return 10
        },
        placement: "bottom",
      }}
      appendTo={() => document.getElementById("tiptap-editor")!}
      shouldShow={(props) => {
        const activeSearch = getMatchHighlights(props.state)
        const [decor] = activeSearch.find(props.from, props.to)
        if (decor?.from === props.from && decor?.to === props.to) {
          return false
        }
        if (props.from === 0 || props.from === props.to) {
          return false
        }
        if (props.editor.$doc.querySelector("AIEdit")) {
          return false
        }
        return true
      }}>
      <div className="relative bg-neutral-100 rounded-lg z-50">
        <Button
          variant="outline"
          size="sm"
          className="text-primary [&_svg]:size-5 px-3 hover:text-primary z-10"
          onClick={() => {
            const { to } = editor.state.selection
            const documentId = searchParams.get("documentId")
            const event = new CustomEvent("inlinecontext", {
              detail: { documentId, context: getSelectedHTML(editor) },
            })
            editor.chain().focus().setTextSelection(to).run()
            const params = new URLSearchParams(searchParams.toString())
            if (params.get("mode") === "editor") {
              params.set("mode", "both")
              navigate({
                search: params.toString(),
              })
            }
            document.dispatchEvent(event)
          }}>
          <IconMessageSparkle />
          Add to Chat
        </Button>
      </div>
    </TiptapBubbleMenu>
  )
}
