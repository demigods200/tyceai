import { useSearchParams } from "next/navigation"
import { IconSparkles } from "@tabler/icons-react"
import { BubbleMenu as TiptapBubbleMenu, useCurrentEditor } from "@tiptap/react"

import { Button } from "../ui/button"

export default function BubbleMenu() {
  const { editor } = useCurrentEditor()
  const searchParams = useSearchParams()

  return (
    <TiptapBubbleMenu
      tippyOptions={{ appendTo: "parent", placement: "bottom", zIndex: 0 }}
      shouldShow={(props) => props.from !== 0 && props.from !== props.to && !props.editor.isActive("promptField")}>
      <div className="bg-neutral-100 rounded-lg">
        <Button
          variant="outline"
          size="icon"
          className="[&_svg]:text-primary [&_svg]:size-4 size-8"
          onClick={() => {
            const { from, to } = editor.state.selection
            const context = editor.state.doc.textBetween(from, to)
            const documentUrl = searchParams.get("documentUrl")
            const event = new CustomEvent("documentcontext", { detail: { documentUrl, context } })
            document.dispatchEvent(event)
            editor.chain().focus().setTextSelection(to).run()
          }}>
          <IconSparkles />
        </Button>
      </div>
    </TiptapBubbleMenu>
  )
}
