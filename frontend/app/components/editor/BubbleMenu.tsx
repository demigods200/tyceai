import { DOMSerializer } from "@tiptap/pm/model"
import { CellSelection } from "@tiptap/pm/tables"
import { BubbleMenu as TiptapBubbleMenu, useCurrentEditor } from "@tiptap/react"
import { useNavigate, useSearchParams } from "react-router"

import IconMessageSparkle from "@/components/icons/IconMessageSparkle"
import { Button } from "@/components/ui/button"
import { ptToPixels } from "@/lib/docx/utils"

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
      tippyOptions={{
        offset() {
          const { $to } = editor.state.selection
          if ($to.parentOffset === 0) {
            // if only node's starting boundary is selected then we need to use node's beforeSpacing(marginTop)
            // as offset so bubble menu is nearby actually selected node
            const y = ptToPixels($to.node().attrs.beforeSpacing ?? 0) + 10
            return [0, -y]
          }
          return [0, 10]
        },
        appendTo: document.body,
        placement: "bottom",
        zIndex: 50,
      }}
      shouldShow={(props) => {
        if (props.from === 0 || props.from === props.to) {
          return false
        }
        if (props.editor.$doc.querySelector("AIEdit")) {
          return false
        }
        return true
      }}>
      <div className="bg-neutral-100 rounded-lg z-50">
        <Button
          variant="outline"
          size="sm"
          className="text-primary [&_svg]:size-5 px-3 hover:text-primary z-10"
          onClick={() => {
            const serializer = DOMSerializer.fromSchema(editor.schema)
            const { to } = editor.state.selection
            const slice = editor.state.selection.content()
            const context = serializer.serializeFragment(slice.content, { document })
            const documentId = searchParams.get("documentId")
            const event = new CustomEvent("inlinecontext", {
              detail: { documentId, context: context.firstElementChild?.getHTML() },
            })
            if (editor.state.selection instanceof CellSelection) {
              const elem = document.createElement("div")
              const table = document.createElement("table")
              table.append(context)
              elem.append(table)
              if (table.firstElementChild?.tagName.toLowerCase() !== "table") {
                event.detail.context = elem.firstElementChild?.outerHTML
              } else {
                event.detail.context = elem.firstElementChild?.getHTML()
              }
            }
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
