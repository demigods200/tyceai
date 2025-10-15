import useMessageStream from "@/hooks/use-message-stream"
import useWorkspace from "@/hooks/use-workspace"
import { IconLoader2 } from "@tabler/icons-react"
import { PaletteIcon, WandSparklesIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { waitForDocument } from "@/lib/tiptap"
import type { CommonProps, ToolCallPart } from "../types"

type StyleDocumentArgs = {
  document_id: string | null
  document_path: string | null
  css: string
}

export default function StyleDocumentTool(props: CommonProps & ToolCallPart<StyleDocumentArgs>) {
  const { args, isLast, isLoading } = props
  const { openTab } = useWorkspace()

  const suffix = isLoading && isLast ? "ing" : "ed"
  const document_id = args?.document_id
  const fileName = args?.document_path?.split("/").at(-1) ?? ""

  async function applyStyle() {
    if (!args?.css) {
      return
    }
    openTab({ documentId: document_id, mode: "both" })
    const editor = await waitForDocument(args?.document_id ?? undefined)
    editor.commands.applyStyle(args.css)
  }

  useMessageStream({
    ...props,
    onStreamEnd: applyStyle,
  })

  return (
    <div className="w-full flex gap-2 items-center text-gray-700 py-1 px-3 select-none">
      <PaletteIcon className="size-4" />
      <span className="inline-flex items-center gap-1 text-sm truncate flex-1">
        {document_id ? `Styl${suffix} ${fileName}` : `Styl${suffix} New Document`}
        {isLoading && isLast && <IconLoader2 className="inline size-4 animate-spin" />}
      </span>
      {!(isLoading && isLast) && (
        <Button size="icon" variant="ghost" className="size-8 [&_svg]:size-4 text-gray-500" onClick={applyStyle}>
          <WandSparklesIcon />
        </Button>
      )}
    </div>
  )
}
