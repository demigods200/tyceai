import { useSearchParams } from "next/navigation"
import { IconQuote, IconQuotes, IconSparkles } from "@tabler/icons-react"
import { DOMSerializer } from "@tiptap/pm/model"
import { BubbleMenu as TiptapBubbleMenu, useCurrentEditor } from "@tiptap/react"

import { Button } from "../ui/button"

export default function BubbleMenu() {
  const { editor } = useCurrentEditor()
  const searchParams = useSearchParams()
  const edits = editor.$doc.querySelectorAll("AIEdit")
  console.log(edits)

  return (
    <TiptapBubbleMenu
      tippyOptions={{ appendTo: "parent", placement: "bottom", zIndex: 0 }}
      shouldShow={(props) => {
        if (props.from === 0 || props.from === props.to) {
          return false
        }
        if (edits.length) {
          return false
        }
        return true
      }}>
      <div className="bg-neutral-100 rounded-lg">
        <Button
          variant="outline"
          size="sm"
          className="[&_svg]:text-primary [&_svg]:size-4 px-3"
          onClick={() => {
            const serializer = DOMSerializer.fromSchema(editor.schema)
            const context = serializer.serializeFragment(editor.state.selection.content().content, { document })
            const documentUrl = searchParams.get("documentUrl")
            const event = new CustomEvent("documentcontext", {
              detail: { documentUrl, context: context.firstElementChild.getHTML() },
            })
            document.dispatchEvent(event)
            const { to } = editor.state.selection
            editor.chain().focus().setTextSelection(to).run()
          }}>
          <IconQuote />
          Quote
        </Button>
      </div>
    </TiptapBubbleMenu>
  )
}
