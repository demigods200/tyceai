import { useEffect, useRef } from "react"

import { debounce } from "@/lib/functions"

type MentionInfo = {
  id: string
  label?: string
  path?: string
  from: number
  to: number
  text: string
}

function collectMentions(doc: any): MentionInfo[] {
  const out: MentionInfo[] = []
  doc.descendants((node: any, pos: number) => {
    if (node.type?.name === "mention") {
      const { id, label, path } = node.attrs ?? {}
      out.push({
        id,
        label,
        path,
        from: pos,
        to: pos + node.nodeSize,
        text: "@" + (label ?? path ?? id ?? ""),
      })
    }
    return true
  })
  return out
}

function mentionsSignature(mentions: MentionInfo[]) {
  // positions change a lot; compare only attrs
  return JSON.stringify(mentions.map((m) => ({ id: m.id, label: m.label, path: m.path })))
}

/** Fires `onMentionsChange(mentions)` ONLY when mentions set changes. */
export function useMentions(
  editor: any,
  onMentionsChange: (mentions: MentionInfo[]) => void,
  { debounceMs = 120, emitInitial = false }: { debounceMs?: number; emitInitial?: boolean } = {},
) {
  const lastSigRef = useRef<string>("")
  const debouncedEmit = useRef(debounce((mentions: MentionInfo[]) => onMentionsChange(mentions), debounceMs)).current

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
