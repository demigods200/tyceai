import { useCurrentEditor } from "@tiptap/react"

import { Button } from "../ui/button"
import { DialogClose, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../ui/dialog"
import { Input } from "../ui/input"
import { Label } from "../ui/label"

export default function LinkForm() {
  const { editor } = useCurrentEditor()

  if (!editor) {
    return null
  }

  return (
    <form
      className="contents"
      onSubmit={(e) => {
        e.preventDefault()
        const formData = new FormData(e.currentTarget)
        let href = formData.get("link")?.toString().trim()

        if (!href) {
          console.warn("Link URL is empty.")
          return
        }

        // Prepend https:// if no protocol is present
        if (!/^https?:\/\//i.test(href)) {
          href = `https://${href}`
        }

        const { state } = editor
        const { from, empty } = state.selection
        const linkAttrs = { href: href, target: "_blank" }
        let transaction = editor.chain().focus()
        if (empty) {
          // If no text is selected, insert the URL as text and mark it as a link
          transaction = transaction.insertContentAt(from, {
            type: "text",
            text: href,
            marks: [
              {
                type: "link",
                attrs: linkAttrs,
              },
            ],
          })
        } else {
          // If text is selected, apply the link to the selection
          transaction = transaction.extendMarkRange("link").setLink(linkAttrs)
        }

        transaction.run()
      }}>
      <DialogHeader>
        <DialogTitle>Add Link</DialogTitle>
        <DialogDescription>Add your URL here</DialogDescription>
      </DialogHeader>
      <div className="flex items-center space-x-2 px-3">
        <div className="grid flex-1 gap-2">
          <Label htmlFor="link">Link</Label>
          <Input id="link" type="text" name="link" placeholder="https://example.com" required />
        </div>
      </div>
      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="secondary">
            Close
          </Button>
        </DialogClose>
        <DialogClose asChild>
          <Button type="submit" variant="primary">
            Link
          </Button>
        </DialogClose>
      </DialogFooter>
    </form>
  )
}
