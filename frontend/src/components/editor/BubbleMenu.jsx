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
          className="[&_svg]:text-primary [&_svg]:hover:text-white"
          onClick={() => editor.chain().focus().convertPromptField().run()}>
          <SparklesIcon />
          Create new prompt
        </Button>
      </div>
    </TiptapBubbleMenu>
  )
}
