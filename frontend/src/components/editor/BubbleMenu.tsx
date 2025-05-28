import { usePathname, useSearchParams } from "next/navigation"
import { DOMSerializer } from "@tiptap/pm/model"
import { CellSelection } from "@tiptap/pm/tables"
import { BubbleMenu as TiptapBubbleMenu, useCurrentEditor } from "@tiptap/react"

import IconMessageSparkle from "../icons/IconMessageSparkle"
import { Button } from "../ui/button"
import { useRouter } from "next/navigation"

export default function BubbleMenu() {
  const { editor } = useCurrentEditor()
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  return (
    <TiptapBubbleMenu
      editor={editor}
      tippyOptions={{ appendTo: document.body, placement: "bottom", zIndex: 50 }}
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
            const documentUrl = searchParams.get("documentUrl")
            const event = new CustomEvent("inlinecontext", {
              detail: { documentUrl, context: context.firstElementChild.getHTML() },
            })
            if (editor.state.selection instanceof CellSelection) {
              const elem = document.createElement("div")
              const table = document.createElement("table")
              table.append(context)
              elem.append(table)
              if (table.firstElementChild.tagName.toLowerCase() !== "table") {
                event.detail.context = elem.firstElementChild.outerHTML
              } else {
                event.detail.context = elem.firstElementChild.getHTML()
              }
            }
            editor.chain().focus().setTextSelection(to).run()
            const params = new URLSearchParams(searchParams.toString())
            if (params.get("mode") === "editor") {
              params.set("mode", "both")
              router.replace(pathname + "?" + params.toString())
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
