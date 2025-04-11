import { IconPhoto } from "@tabler/icons-react"
import { useCurrentEditor } from "@tiptap/react"
import { ImageIcon } from "lucide-react"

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
import { Toggle } from "../ui/toggle"

export default function ImagePicker() {
  const { editor } = useCurrentEditor()

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Toggle value="Link" pressed={false} aria-label="Toggle Image" size="sm">
          <IconPhoto />
        </Toggle>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <form
          className="contents"
          onSubmit={(e) => {
            e.preventDefault()
            const formData = new FormData(e.target)
            const image = formData.get("image")
            editor.commands.setImage({ src: image })
            // TODO:
            // editor.commands.setImage({
            //   src: "https://example.com/foobar.png",
            //   alt: "A boring example image",
            //   title: "An example",
            // })
          }}>
          <DialogHeader>
            <DialogTitle>Add Image</DialogTitle>
            <DialogDescription>Add your URL here</DialogDescription>
          </DialogHeader>
          <div className="flex items-center space-x-2">
            <div className="grid flex-1 gap-2">
              <Label htmlFor="image" className="sr-only">
                Link
              </Label>
              <Input id="image" name="image" placeholder="https://example.com/foo.jpg" />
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
