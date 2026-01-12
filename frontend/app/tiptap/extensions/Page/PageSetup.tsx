import { useCurrentEditor, useEditorState } from "@tiptap/react"

import { Button } from "@/components/ui/button"
import { DialogClose, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import type { Margins } from "../TiptapPages/types"

export default function PageSetup() {
  const { editor } = useCurrentEditor()
  const defaultValues =
    useEditorState({
      editor,
      selector({ editor }) {
        console.log({ attrs: editor?.state.doc.attrs })
        return editor?.state.doc.attrs ?? {}
      },
    }) ?? {}

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        const formData = new FormData(e.currentTarget)
        const data: Partial<Margins> = {}
        for (const [key, val] of formData.entries()) {
          data[key as keyof Margins] = +val.toString()
        }
        editor
          ?.chain()
          .focus()
          .setMargin(data as Margins)
          .run()
      }}>
      <DialogHeader>
        <DialogTitle>Page Setup</DialogTitle>
      </DialogHeader>
      <h2 className="p-4 pb-0">Margins (in cms)</h2>
      <div className="flex gap-4 p-4">
        <div className="grid items-center gap-4">
          <Label htmlFor="marginTop">Top</Label>
          <Input id="marginTop" name="top" defaultValue={defaultValues.marginTop} />
        </div>
        <div className="grid items-center gap-4">
          <Label htmlFor="marginBottom">Bottom</Label>
          <Input id="marginBottom" name="bottom" defaultValue={defaultValues.marginBottom} />
        </div>
        <div className="grid items-center gap-4">
          <Label htmlFor="marginLeft">Left</Label>
          <Input id="marginLeft" name="left" defaultValue={defaultValues.marginLeft} />
        </div>
        <div className="grid items-center gap-4">
          <Label htmlFor="marginRight">Right</Label>
          <Input id="marginRight" name="right" defaultValue={defaultValues.marginRight} />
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
            Save
          </Button>
        </DialogClose>
      </DialogFooter>
    </form>
  )
}
