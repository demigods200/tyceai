"use client"

import { IconChevronRight } from "@tabler/icons-react"

import { Button } from "../ui/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "../ui/dialog"

export default function SourcePreview({ children }) {
  return (
    <Dialog>
      <DialogTrigger className="cursor-pointer" asChild>
        <Button variant="link" className="gap-0 p-0 h-max">
          Sources <IconChevronRight />
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl" aria-describedby="Sources">
        <DialogHeader>
          <DialogTitle>Sources</DialogTitle>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  )
}
