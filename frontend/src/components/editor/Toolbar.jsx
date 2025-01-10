import { DialogDescription } from "@radix-ui/react-dialog"
import { Label } from "@radix-ui/react-dropdown-menu"
import {
  Bold,
  CodeIcon,
  ImageIcon,
  Italic,
  LinkIcon,
  ListIcon,
  ListOrderedIcon,
  Redo2Icon,
  RemoveFormattingIcon,
  SparklesIcon,
  Strikethrough,
  TableIcon,
  UnderlineIcon,
  Undo2Icon,
} from "lucide-react"

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { Button } from "../ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "../ui/dialog"
import { Input } from "../ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover"
import { Textarea } from "../ui/textarea"
import { useEditorContext } from "./Editor"
import Generate from "./Generate"

export default function Toolbar() {
  const editor = useEditorContext()

  return (
    <ToggleGroup type="multiple">
      <ToggleGroupItem
        value="undo"
        aria-label="Undo"
        disabled={!editor?.can().undo()}
        onClick={() => {
          editor?.chain().focus().undo().run()
        }}>
        <Undo2Icon />
      </ToggleGroupItem>
      <ToggleGroupItem
        value="redo"
        aria-label="Redo"
        disabled={!editor?.can().undo()}
        onClick={() => {
          editor?.chain().focus().redo().run()
        }}>
        <Redo2Icon />
      </ToggleGroupItem>
      <ToggleGroupItem
        value="bold"
        aria-label="Toggle bold"
        pressed={editor?.isActive("bold")}
        onPressedChange={() => {}}
        onClick={() => {
          editor?.chain().focus().toggleBold().run()
        }}>
        <Bold />
      </ToggleGroupItem>
      <ToggleGroupItem
        value="italic"
        aria-label="Toggle italic"
        onClick={() => {
          editor?.chain().focus().toggleItalic().run()
        }}>
        <Italic />
      </ToggleGroupItem>
      <ToggleGroupItem
        value="underline"
        aria-label="Toggle underline"
        onClick={() => {
          editor?.chain().focus().toggleUnderline().run()
        }}>
        <UnderlineIcon />
      </ToggleGroupItem>
      <ToggleGroupItem
        value="strikethrough"
        aria-label="Toggle strikethrough"
        onClick={() => {
          editor?.chain().focus().toggleStrike().run()
        }}>
        <Strikethrough />
      </ToggleGroupItem>
      <ToggleGroupItem
        value="code"
        aria-label="Toggle code"
        onClick={() => {
          editor?.chain().focus().toggleCode().run()
        }}>
        <CodeIcon />
      </ToggleGroupItem>
      <ToggleGroupItem
        value="clear_formatting"
        pressed={false}
        aria-label="Clear Formatting"
        onClick={() => {
          editor?.chain().focus().unsetAllMarks().run()
        }}>
        <RemoveFormattingIcon />
      </ToggleGroupItem>
      <ToggleGroupItem
        value="unordered_list"
        aria-label="Toggle Unordered List"
        onClick={() => {
          editor?.chain().focus().toggleBulletList().run()
        }}>
        <ListIcon />
      </ToggleGroupItem>
      <ToggleGroupItem
        value="ordered_list"
        aria-label="Toggle Ordered List"
        onClick={() => {
          editor?.chain().focus().toggleOrderedList().run()
        }}>
        <ListOrderedIcon />
      </ToggleGroupItem>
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
                <Input id="link" name="link" defaultValue="https://ui.shadcn.com/docs/installation" />
              </div>
            </div>
            <DialogFooter>
              <DialogClose asChild>
                <Button type="button" variant="secondary">
                  Close
                </Button>
              </DialogClose>
              <Button type="submit">Link</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog>
        <DialogTrigger asChild>
          <ToggleGroupItem value="Link" pressed={false} aria-label="Toggle Link">
            <ImageIcon />
          </ToggleGroupItem>
        </DialogTrigger>
        <DialogContent className="sm:max-w-[425px]">
          <form
            className="contents"
            onSubmit={(e) => {
              e.preventDefault()
              editor.commands.setImage({ src: "https://example.com/foobar.png" })
              editor.commands.setImage({
                src: "https://example.com/foobar.png",
                alt: "A boring example image",
                title: "An example",
              })
            }}>
            <DialogHeader>
              <DialogTitle>Add Image</DialogTitle>
              <DialogDescription>Add your URL here</DialogDescription>
            </DialogHeader>
            <div className="flex items-center space-x-2">
              <div className="grid flex-1 gap-2">
                <Label htmlFor="link" className="sr-only">
                  Link
                </Label>
                <Input id="link" name="link" defaultValue="https://ui.shadcn.com/docs/installation" />
              </div>
            </div>
            <DialogFooter>
              <DialogClose asChild>
                <Button type="button" variant="secondary">
                  Close
                </Button>
              </DialogClose>
              <Button type="submit">Link</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <ToggleGroupItem
        value="table"
        aria-label="table"
        onClick={() => {
          editor?.chain().focus().insertTable().run()
        }}>
        <TableIcon />
      </ToggleGroupItem>
      <Generate />
    </ToggleGroup>
  )
}
