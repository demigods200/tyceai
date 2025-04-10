import { useCurrentEditor } from "@tiptap/react"
import { LinkIcon } from "lucide-react"

import { Dialog, DialogContent, DialogTrigger } from "../ui/dialog"
import { Toggle } from "../ui/toggle"
import LinkForm from "./LinkForm"

export default function LinkDialog() {
  const { editor } = useCurrentEditor()

  const handleToggleClick = (event) => {
    // Unset a link if current selection is inside a link
    if (editor?.isActive("link")) {
      editor.chain().focus().unsetLink().run()
      event.preventDefault() // Prevent DialogTrigger's default action
    }
  }

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Toggle
          value="Link"
          pressed={editor?.isActive("link")}
          aria-label="Toggle Link"
          size="sm"
          onClick={handleToggleClick}>
          <LinkIcon />
        </Toggle>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <LinkForm />
      </DialogContent>
    </Dialog>
  )
}
