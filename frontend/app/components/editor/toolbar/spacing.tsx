import * as Checkbox from "@radix-ui/react-checkbox"
import { IconCheck, IconLineHeight } from "@tabler/icons-react"
import { useCurrentEditor, useEditorState, type Editor } from "@tiptap/react"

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
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Separator } from "@/components/ui/separator"
import { Toggle } from "@/components/ui/toggle"

function InlineCheckbox({ children, ...props }: React.ComponentProps<typeof Checkbox.Root>) {
  return (
    <Checkbox.Root
      className="group flex items-center text-left gap-2 text-sm px-4 py-2 data-[state=unchecked]:pl-10 w-full cursor-pointer hover:bg-neutral-100 rounded-lg"
      {...props}>
      <Checkbox.Indicator>
        <IconCheck className="size-4" />
      </Checkbox.Indicator>
      {children}
    </Checkbox.Root>
  )
}

function CustomSpacingForm({
  editor,
  lineSpacing,
  beforeSpacing,
  afterSpacing,
}: {
  editor: Editor
  lineSpacing: number
  beforeSpacing: number
  afterSpacing: number
}) {
  return (
    <Dialog>
      <DialogTrigger asChild className="pl-10 py-2 rounded-lg hover:bg-neutral-100 w-full text-sm text-left">
        <InlineCheckbox checked={false}>Custom Spacing</InlineCheckbox>
      </DialogTrigger>
      <DialogContent className="w-sm">
        <DialogHeader className="space-y-0">
          <DialogTitle>Custom spacing</DialogTitle>
          <DialogDescription className="sr-only">Custom line spacing and paragraph spacing</DialogDescription>
        </DialogHeader>
        <form
          id="spacing"
          className="px-4 flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault()
            const formData = new FormData(e.currentTarget)
            const lineSpacing = parseInt(formData.get("lineSpacing")?.toString() ?? "")
            const before = parseInt(formData.get("beforeSpacing")?.toString() ?? "")
            const after = parseInt(formData.get("afterSpacing")?.toString() ?? "")
            editor.chain().focus().setSpacing({ before, after }).setLineSpacing(lineSpacing).run()
          }}>
          <div className="flex items-center space-x-2 px-3">
            <div className="grid flex-1 gap-2">
              <Label htmlFor="line-spacing">Line Spacing</Label>
              <Input id="line-spacing" type="text" name="lineSpacing" defaultValue={lineSpacing} required />
            </div>
          </div>
          <div className="px-3 space-y-3">
            <h4 className="font-semibold">Paragraph Spacing (pts)</h4>
            <div className="flex items-center space-x-2">
              <div className="grid flex-1 gap-2">
                <Label htmlFor="before-spacing">Before</Label>
                <Input id="before-spacing" type="text" name="beforeSpacing" defaultValue={beforeSpacing} required />
              </div>
              <div className="grid flex-1 gap-2">
                <Label htmlFor="after-spacing">After</Label>
                <Input id="after-spacing" type="text" name="afterSpacing" defaultValue={afterSpacing} required />
              </div>
            </div>
          </div>
        </form>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="secondary">Cancel</Button>
          </DialogClose>
          <DialogClose asChild>
            <Button form="spacing" type="submit" variant="primary">
              Apply
            </Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export default function Spacing() {
  const { editor } = useCurrentEditor()
  if (!editor) {
    return null
  }

  const { beforeSuffix, afterSuffix, nodeType, lineSpacing, beforeSpacing, afterSpacing } = useEditorState({
    editor,
    selector({ editor }) {
      const resolvedPos = editor.state.selection.$anchor
      let { beforeSpacing = 10, afterSpacing = 10, lineSpacing = 1 } = resolvedPos.parent.attrs
      let nodeType = resolvedPos.parent.type.name
      if (resolvedPos.node(resolvedPos.depth - 1)?.type.name === "listItem") {
        ;({ beforeSpacing, afterSpacing, lineSpacing } = resolvedPos.node(resolvedPos.depth - 1).attrs)
        nodeType = "list item"
      }
      const beforeSuffix = beforeSpacing ? "Remove" : "Add"
      const afterSuffix = afterSpacing ? "Remove" : "Add"
      return { beforeSuffix, afterSuffix, nodeType, lineSpacing, beforeSpacing, afterSpacing }
    },
  })

  const lineHeights = { 1: "Single", 1.15: undefined, 1.5: undefined, 2: "Double" }

  return (
    <Popover>
      <Toggle value="align" aria-label="text alignment" pressed={false} size="sm" asChild>
        <PopoverTrigger asChild>
          <IconLineHeight />
        </PopoverTrigger>
      </Toggle>
      <PopoverContent className="w-72 flex flex-col items-start p-1">
        {Object.entries(lineHeights)
          .sort((a, b) => +a[0] - +b[0])
          .map(([lineHeight, label]) => (
            <InlineCheckbox
              key={lineHeight}
              checked={lineSpacing === +lineHeight}
              onCheckedChange={() => {
                editor.chain().focus().setLineSpacing(+lineHeight).run()
              }}>
              {label ?? lineHeight}
            </InlineCheckbox>
          ))}
        {!(lineSpacing in lineHeights) && <InlineCheckbox checked>Custom: {lineSpacing}</InlineCheckbox>}
        <Separator orientation="horizontal" className="my-1" />
        <InlineCheckbox
          checked={false}
          onCheckedChange={() => {
            const spacing = beforeSpacing ? 0 : 10
            editor.chain().focus().setSpacing({ before: spacing }).run()
          }}>
          {beforeSuffix} space before {nodeType}
        </InlineCheckbox>
        <InlineCheckbox
          checked={false}
          onCheckedChange={() => {
            const spacing = afterSpacing ? 0 : 10
            editor.chain().focus().setSpacing({ after: spacing }).run()
          }}>
          {afterSuffix} space after {nodeType}
        </InlineCheckbox>
        <Separator orientation="horizontal" className="my-1" />
        <CustomSpacingForm
          editor={editor}
          lineSpacing={lineSpacing}
          beforeSpacing={beforeSpacing}
          afterSpacing={afterSpacing}
        />
      </PopoverContent>
    </Popover>
  )
}
