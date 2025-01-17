import { useEditorContext } from "@/components/editor/TiptapEditor"
import { Button } from "@/components/ui/button"
import { DialogClose, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export default function PageSetup() {
  const editor = useEditorContext()
  const defaultValues = editor.getAttributes("page")

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        const formData = new FormData(e.target)
        const data = Object.fromEntries(formData.entries())
        editor.chain().focus().updatePadding(data).run()
      }}>
      <DialogHeader>
        <DialogTitle>Page Setup</DialogTitle>
      </DialogHeader>
      <h2 className="pt-4">Margins (in pixels)</h2>
      <div className="flex gap-4 py-4">
        <div className="grid items-center gap-4">
          <Label htmlFor="marginTop">Top</Label>
          <Input id="marginTop" name="marginTop" defaultValue={defaultValues.marginTop} />
        </div>
        <div className="grid items-center gap-4">
          <Label htmlFor="marginBottom">Bottom</Label>
          <Input id="marginBottom" name="marginBottom" defaultValue={defaultValues.marginBottom} />
        </div>
        <div className="grid items-center gap-4">
          <Label htmlFor="marginLeft">Left</Label>
          <Input id="marginLeft" name="marginLeft" defaultValue={defaultValues.marginLeft} />
        </div>
        <div className="grid items-center gap-4">
          <Label htmlFor="marginRight">Right</Label>
          <Input id="marginRight" name="marginRight" defaultValue={defaultValues.marginRight} />
        </div>
      </div>
      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="secondary">
            Close
          </Button>
        </DialogClose>
        <DialogClose asChild>
          <Button type="submit">Save</Button>
        </DialogClose>
      </DialogFooter>
    </form>
  )
}
