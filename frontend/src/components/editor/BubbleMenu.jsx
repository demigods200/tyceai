import { useSearchParams } from "next/navigation"
import { IconQuote, IconQuotes, IconSparkles } from "@tabler/icons-react"
import { DOMSerializer } from "@tiptap/pm/model"
import { BubbleMenu as TiptapBubbleMenu, useCurrentEditor } from "@tiptap/react"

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
          className="[&_svg]:text-primary [&_svg]:size-4 px-3"
          onClick={() => {
            const serializer = DOMSerializer.fromSchema(editor.schema)
            const context = serializer.serializeFragment(editor.state.selection.content().content, { document })
            const documentUrl = searchParams.get("documentUrl")
            const event = new CustomEvent("inlinecontext", {
              detail: { documentUrl, context: context.firstElementChild.getHTML() },
            })
            const { to } = editor.state.selection
            editor.chain().focus().setTextSelection(to).run()
            document.dispatchEvent(event)
          }}>
          <IconQuote />
          Quote
        </Button>
      </div>
    </TiptapBubbleMenu>
  )
}
