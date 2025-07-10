import type { MouseEvent } from "react"
import { IconLink } from "@tabler/icons-react"
import { useCurrentEditor } from "@tiptap/react"

import { Dialog, DialogContent, DialogTrigger } from "../ui/dialog"
import { Toggle } from "../ui/toggle"
import LinkForm from "./LinkForm"

export default function LinkDialog() {
  const { editor } = useCurrentEditor()

  const handleToggleClick = (event: MouseEvent) => {
    // Unset a link if current selection is inside a link
    if (editor?.isActive("link")) {
      editor.chain().focus().unsetLink().run()
      event.preventDefault() // Prevent DialogTrigger's default action
    }
  }

  if (!editor) {
    return null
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
          <IconLink />
        </Toggle>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <LinkForm />
      </DialogContent>
    </Dialog>
  )
}
