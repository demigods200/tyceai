import type { MouseEvent } from "react"
import { IconLink } from "@tabler/icons-react"
import { useCurrentEditor, useEditorState } from "@tiptap/react"

import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog"
import { Toggle } from "@/components/ui/toggle"
import LinkForm from "../LinkForm"

export default function Link() {
  const { editor } = useCurrentEditor()
  const isLink =
    useEditorState({
      editor,
      selector(context) {
        return context.editor?.isActive("link")
      },
    }) ?? false

  const handleToggleClick = (event: MouseEvent) => {
    // Unset a link if current selection is inside a link
    if (editor?.isActive("link")) {
      editor?.chain().focus().unsetLink().run()
      event.preventDefault() // Prevent DialogTrigger's default action
    }
  }

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Toggle value="Link" pressed={isLink} aria-label="Toggle Link" size="sm" onClick={handleToggleClick}>
          <IconLink />
        </Toggle>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <LinkForm />
      </DialogContent>
    </Dialog>
  )
}
