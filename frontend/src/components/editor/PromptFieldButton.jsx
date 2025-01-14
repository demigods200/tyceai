import PromptFieldForm from "@/tiptap/extensions/PromptField/PromptFieldForm"
import { TextCursorIcon } from "lucide-react"

import { ToggleGroupItem } from "../ui/toggle-group"
import { useEditorContext } from "./Editor"

export default function PromptFieldButton() {
  const editor = useEditorContext()

  return (
    <PromptFieldForm
      onSubmit={(vals) => {
        editor.chain().focus().addPromptField(vals).run()
      }}>
      <ToggleGroupItem value="prompt-field" aria-label="add prompt field" asChild>
        <TextCursorIcon />
      </ToggleGroupItem>
    </PromptFieldForm>
  )
}
