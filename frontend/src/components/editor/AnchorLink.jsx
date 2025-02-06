import { LinkIcon } from "lucide-react"

import { Dialog, DialogContent, DialogTrigger } from "../ui/dialog"
import { Toggle } from "../ui/toggle"
import AnchorForm from "./AnchorForm"

export default function AnchorLink() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Toggle value="Link" pressed={false} aria-label="Toggle Link" size="sm">
          <LinkIcon />
        </Toggle>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <AnchorForm />
      </DialogContent>
    </Dialog>
  )
}
