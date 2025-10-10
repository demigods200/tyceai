import { useEffect, useRef } from "react"

import type { MentionItem } from "@/components/chat/compose/suggestion-list"
import { debounce } from "@/lib/functions"

function collectMentions(doc: any): MentionItem[] {
  const out: MentionItem[] = []
  doc.descendants((node: any, pos: number) => {
    if (node.type?.name === "mention") {
      const { id, label } = node.attrs ?? {}
      out.push({
        id,
        label,
      })
    }
    return true
  })
  return out
}

function mentionsSignature(mentions: MentionItem[]) {
  return JSON.stringify(mentions.map((m) => ({ id: m.id, label: m.label, path: m.path })))
}

export function useMentions(
  editor: any,
  onMentionsChange: (mentions: MentionItem[]) => void,
  { debounceMs = 120, emitInitial = false }: { debounceMs?: number; emitInitial?: boolean } = {},
) {
  const lastSigRef = useRef<string>("")
  const debouncedEmit = useRef(debounce((mentions: MentionItem[]) => onMentionsChange(mentions), debounceMs)).current

  useEffect(() => {
    if (!editor) return

    // seed signature without emitting (unless emitInitial=true)
    const initialMentions = collectMentions(editor.state.doc)
    lastSigRef.current = mentionsSignature(initialMentions)
    if (emitInitial) onMentionsChange(initialMentions)

    const handler = ({ editor: ed, transaction }: any) => {
      if (!transaction.docChanged) return

      const mentions = collectMentions(ed.state.doc)
      const sig = mentionsSignature(mentions)
      if (sig === lastSigRef.current) return // no change in mentions

      lastSigRef.current = sig
      debouncedEmit(mentions)
    }

    editor.on("update", handler)
    return () => editor.off("update", handler)
  }, [editor, debouncedEmit, onMentionsChange, emitInitial])
}
