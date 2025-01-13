import { LinkIcon } from "lucide-react"

import { Button } from "../ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "../ui/dialog"
import { Input } from "../ui/input"
import { Label } from "../ui/label"
import { ToggleGroupItem } from "../ui/toggle-group"

export default function AnchorLink() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <ToggleGroupItem value="Link" pressed={false} aria-label="Toggle Link">
          <LinkIcon />
        </ToggleGroupItem>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <form
          className="contents"
          onSubmit={(e) => {
            e.preventDefault()
            const formData = new FormData(e.target)
            const href = formData.get("link")
            editor?.chain().focus().setLink({ href }).run()
          }}>
          <DialogHeader>
            <DialogTitle>Add Link</DialogTitle>
            <DialogDescription>Add your URL here</DialogDescription>
          </DialogHeader>
          <div className="flex items-center space-x-2">
            <div className="grid flex-1 gap-2">
              <Label htmlFor="link" className="sr-only">
                Link
              </Label>
              <Input id="link" type="url" name="link" placeholder="https://example.com" />
            </div>
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="secondary">
                Close
              </Button>
            </DialogClose>
            <DialogClose asChild>
              <Button type="submit">Link</Button>
            </DialogClose>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
