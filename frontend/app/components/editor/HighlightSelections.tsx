import { useEditorStore } from "@/hooks/use-editor-store"
import { IconX } from "@tabler/icons-react"

import { Button } from "../ui/button"

export default function HighlightSelections() {
  const editor = useEditorStore(({ editor }) => editor)
  const nodeHighlights = useEditorStore(({ nodeHighlights }) => nodeHighlights)
  const setNodeHighlights = useEditorStore(({ setNodeHighlights }) => setNodeHighlights)

  if (!nodeHighlights || !editor) {
    return null
  }

  return (
    <div>
      <h1>HighlightSelections</h1>
      <Button
        onClick={() => {
          editor?.chain().focus().toggleHighlight().run()
        }}>
        Toggle Highlights
      </Button>
      <Button size="icon" variant="ghost" onClick={() => {}}>
        <IconX />
      </Button>
    </div>
  )
}
