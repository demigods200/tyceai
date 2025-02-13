import { BubbleMenu as TiptapBubbleMenu, useCurrentEditor } from "@tiptap/react"
import { SparklesIcon } from "metal-icons/24/solid"

import { Button } from "../ui/button"

export default function BubbleMenu() {
  const { editor } = useCurrentEditor()

  return (
    <TiptapBubbleMenu
      tippyOptions={{ appendTo: "parent", placement: "bottom", zIndex: 0 }}
      shouldShow={(props) => props.from !== 0 && props.from !== props.to && !props.editor.isActive("promptField")}>
      <div className="p-2 bg-neutral-100 rounded-lg">
        <Button
          variant="outline"
          className="[&_svg]:text-primary"
          onClick={() => {
            const { from } = editor.state.selection
            editor.chain().focus().convertPromptField().run()
            // after adding prompt field the editor re-renders and we want to click the prompt field after that so it doesn't disappear instantly (because of re-render)
            setTimeout(() => {
              editor.commands.setNodeSelection(from)
              editor.view.nodeDOM(from).querySelector("button").click()
            }, 0)
          }}>
          <SparklesIcon />
          Create new prompt
        </Button>
      </div>
    </TiptapBubbleMenu>
  )
}
