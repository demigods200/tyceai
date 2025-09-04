import { useEditorStore } from "@/hooks/use-editor-store"

import { Button } from "../ui/button"

export default function HighlightSelections() {
  const editor = useEditorStore(({ editor }) => editor)
  const nodeHighlights = useEditorStore(({ nodeHighlights }) => nodeHighlights)
  const setNodeHighlights = useEditorStore(({ setNodeHighlights }) => setNodeHighlights)

  if (!nodeHighlights || nodeHighlights.length === 0 || !editor) {
    return null
  }

  return (
    <div className="flex items-center absolute bottom-24 left-1/2 -translate-x-1/2 bg-white rounded-xl p-2 animate-in slide-in-from-bottom fade-in transition-all select-none shadow-[0px_10px_20px_rgba(0,_0,_0,_0.05)] border border-black/10 z-50">
      <Button
        variant="ghost"
        className="tracking-tight text-xs px-2 h-8"
        onClick={() => {
          setNodeHighlights([])
          editor.view.dispatch(editor.state.tr)
        }}>
        Toggle highlights
      </Button>
    </div>
  )
}
