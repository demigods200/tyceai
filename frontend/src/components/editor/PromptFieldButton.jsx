import PromptFieldForm from "@/tiptap/extensions/PromptField/PromptFieldForm"
import { useCurrentEditor } from "@tiptap/react"
import { TextCursorIcon } from "lucide-react"

import { Toggle } from "../ui/toggle"

export default function PromptFieldButton() {
  const { editor } = useCurrentEditor()

  return (
    <PromptFieldForm
      className="h-9"
      onSubmit={(vals) => {
        editor.chain().focus().addPromptField(vals).run()
      }}>
      <Toggle pressed={false} value="prompt-field" aria-label="Add prompt field" size="sm" asChild>
        <TextCursorIcon />
      </Toggle>
    </PromptFieldForm>
  )
}
