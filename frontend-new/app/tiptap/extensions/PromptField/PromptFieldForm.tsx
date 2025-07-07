import { PopoverClose } from "@radix-ui/react-popover"
import { IconTrash } from "@tabler/icons-react"
import { useCurrentEditor } from "@tiptap/react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Textarea } from "@/components/ui/textarea"

type Props = {
  onSubmit: (data: Record<string, any>) => void
  children: React.ReactNode
  className?: string
  defaultValues?: Record<string, any>
  open?: boolean
  onOpenChange?: (open: boolean) => void
}

export default function PromptFieldForm({
  onSubmit,
  children,
  className,
  defaultValues = {},
  open,
  onOpenChange,
}: Props) {
  const { editor } = useCurrentEditor()
  const creating = Object.keys(defaultValues).length === 0

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger className={className}>{children}</PopoverTrigger>
      <PopoverContent align={creating ? "end" : "start"} className="w-96 rounded-2xl">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            const formData = new FormData(e.currentTarget)
            const data = Object.fromEntries(formData.entries())
            onSubmit(data)
          }}>
          <p className="text-base font-bold" style={{ color: "#0061fd" }}>
            {creating ? "Create" : "Edit"} prompt
          </p>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-4 items-center gap-2">
              <Label htmlFor="field">Prompt name</Label>
              <Input id="field" name="field" defaultValue={defaultValues.field} className="col-span-3" />
            </div>
            <div className="grid grid-cols-4 items-center gap-2">
              <Label htmlFor="prompt">Prompt instructions</Label>
              <Textarea id="prompt" name="prompt" defaultValue={defaultValues.prompt} className="col-span-3" />
            </div>
          </div>
          <footer className="flex">
            {!creating && (
              <PopoverClose asChild>
                <Button
                  type="button"
                  variant="ghost"
                  className="hover:bg-transparent px-0 font-bold"
                  onClick={() => {
                    editor?.commands.command(({ state, tr }) => {
                      state.selection.replaceWith(tr, state.schema.text(defaultValues.field))
                      return true
                    })
                  }}>
                  <IconTrash strokeWidth={2} color="rgba(98, 99, 115, 1)" />
                  Remove
                </Button>
              </PopoverClose>
            )}
            <PopoverClose asChild>
              <Button variant="primary-outline" type="submit" className="ml-auto">
                Save
              </Button>
            </PopoverClose>
          </footer>
        </form>
      </PopoverContent>
    </Popover>
  )
}
