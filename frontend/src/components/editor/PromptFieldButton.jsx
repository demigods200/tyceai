import PromptFieldForm from "@/tiptap/extensions/PromptField/PromptFieldForm"
import { TextCursorIcon } from "lucide-react"

import { Toggle } from "../ui/toggle"
import { useEditorContext } from "./TiptapEditor"

export default function PromptFieldButton() {
  const editor = useEditorContext()

  return (
    <PromptFieldForm
      onSubmit={(vals) => {
        editor.chain().focus().addPromptField(vals).run()
      }}>
      <Toggle pressed={false} value="prompt-field" aria-label="add prompt field" asChild>
        <TextCursorIcon />
      </Toggle>
    </PromptFieldForm>
  )
}
