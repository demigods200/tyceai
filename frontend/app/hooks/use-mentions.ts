import { useEffect, useRef } from "react"
import { useAttachmentStore, type Attachment } from "@/stores/attachment-store"
import { useTabStore } from "@/stores/workspace-store"
import type { Editor, EditorEvents } from "@tiptap/react"

import type { MentionItem } from "@/components/chat/compose/suggestion-list"
import { debounce } from "@/lib/functions"
import useAttachments from "./use-attachment"

function collectMentions(doc: any): MentionItem[] {
  const out: MentionItem[] = []
  doc.descendants((node: any) => {
    if (node.type?.name === "mention") {
      const { id, label, path } = node.attrs ?? {}
      out.push({ id, label, path })
    }
    return true
  })
  return out
}

function mentionsSignature(mentions: MentionItem[]) {
  return JSON.stringify(mentions.map((m) => ({ id: m.id })))
}

export function useMentions(editor: Editor | null) {
  const lastSigRef = useRef<string>("")
  // We need this to ensure cursor-like behavior:
  // Removing the mention of an attachment that was added manually, should not remove the attachment.
  const trackedMentionsRef = useRef<MentionItem[]>([])
  const { setAttachments, initAttachments, setAddDocumentContext } = useAttachmentStore()
  const { addAttachments } = useAttachments()

  const handleMentionChanges = useRef(
    debounce((currentMentions: MentionItem[]) => {
      const currentAttachments = useAttachmentStore.getState().attachments
      const currentDocumentId = useTabStore.getState().currentTab?.metadata?.id

      const removedMentions = trackedMentionsRef.current.filter(
        (mention) => !currentMentions.some((m) => m.id === mention.id),
      )

      if (removedMentions.length > 0) {
        removedMentions.forEach((mention) => {
          setAttachments((oldAttch) => oldAttch.filter((attch) => attch.name !== mention.label))
          trackedMentionsRef.current = trackedMentionsRef.current.filter((m) => m.id !== mention.id)
        })
      }

      const mentionsToAttach = currentMentions.filter((mention) => {
        if (trackedMentionsRef.current.some((m) => m.id === mention.id)) {
          return false
        }
        if (currentAttachments.some((att) => att.name === mention.label)) {
          return false
        }
        if (mention.id === currentDocumentId || mention.id === "__new_tab__") {
          setAddDocumentContext(true)
          return false
        }
        return true
      })

      if (mentionsToAttach.length > 0) {
        trackedMentionsRef.current.push(...mentionsToAttach)
        setAttachments((old) => [
          ...old,
          ...mentionsToAttach.map(
            (mention) =>
              ({
                documentId: mention.id,
                name: mention.label,
                virtual_path: mention.path,
                status: "completed",
              }) as Attachment,
          ),
        ])
      }
    }, 120),
  ).current

  useEffect(() => {
    if (!editor) return

    const initialMentions = collectMentions(editor.state.doc)

    lastSigRef.current = mentionsSignature(initialMentions)

    const handler = ({ editor: ed, transaction }: EditorEvents["update"]) => {
      if (!transaction.docChanged) return

      // Only trigger if the mentions have changed
      const currentMentions = collectMentions(ed.state.doc)
      const sig = mentionsSignature(currentMentions)
      if (sig === lastSigRef.current) return

      lastSigRef.current = sig
      handleMentionChanges(currentMentions)
    }

    editor.on("update", handler)
    return () => {
      editor.off("update", handler)
    }
  }, [editor, handleMentionChanges])
}
