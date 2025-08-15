import { IconPhoto } from "@tabler/icons-react"
import { useCurrentEditor } from "@tiptap/react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Toggle } from "@/components/ui/toggle"

export default function Image() {
  const { editor } = useCurrentEditor()

  if (!editor) {
    return null
  }

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Toggle value="Image" pressed={false} aria-label="Toggle Image" size="sm">
          <IconPhoto />
        </Toggle>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <form
          className="contents"
          onSubmit={(e) => {
            e.preventDefault()
            const formData = new FormData(e.currentTarget)
            const image = formData.get("image")!.toString()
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
          <div className="flex items-center space-x-2 px-2">
            <div className="grid flex-1 gap-2">
              <Label htmlFor="image">Image URL</Label>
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
              <Button type="submit" variant="primary">
                Link
              </Button>
            </DialogClose>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
