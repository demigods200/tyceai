import { useSearchParams } from "next/navigation"
import { DOMSerializer } from "@tiptap/pm/model"
import { BubbleMenu as TiptapBubbleMenu, useCurrentEditor } from "@tiptap/react"

import IconMessageSparkle from "../icons/IconMessageSparkle"
import { Button } from "../ui/button"

export default function BubbleMenu() {
  const { editor } = useCurrentEditor()
  const searchParams = useSearchParams()

  return (
    <TiptapBubbleMenu
      tippyOptions={{ appendTo: "parent", placement: "bottom", zIndex: 0 }}
      shouldShow={(props) => {
        if (props.from === 0 || props.from === props.to) {
          return false
        }
        if (props.editor.$doc.querySelector("AIEdit")) {
          return false
        }
        return true
      }}>
      <div className="bg-neutral-100 rounded-lg">
        <Button
          variant="outline"
          size="sm"
          className="text-primary [&_svg]:size-5 px-3 hover:text-primary z-10"
          onClick={() => {
            const serializer = DOMSerializer.fromSchema(editor.schema)
            const { from, to } = editor.state.selection
            const slice = editor.state.doc.slice(from, to, true)
            const context = serializer.serializeFragment(slice.content, { document })
            const documentUrl = searchParams.get("documentUrl")
            const event = new CustomEvent("inlinecontext", {
              detail: { documentUrl, context: context.firstElementChild.getHTML() },
            })
            editor.chain().focus().setTextSelection(to).run()
            document.dispatchEvent(event)
          }}>
          <IconMessageSparkle />
          Add to Chat
        </Button>
      </div>
    </TiptapBubbleMenu>
  )
}
