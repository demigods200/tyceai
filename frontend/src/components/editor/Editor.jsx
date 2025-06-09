"use client"

import { useEffect } from "react"
import { useSearchParams } from "next/navigation"
import { useEditorStore } from "@/hooks/use-editor-store"

import AIEditNavigation from "./AIEditNavigation"
import TiptapEditor from "./TiptapEditor"

// import { DevTools } from "@/components/editor/DevTools"

function getEmptyDocumentContent() {
  return {
    type: "doc",
    content: [
      {
        type: "page",
        attrs: {
          marginTop: 96,
          marginBottom: 96,
          marginLeft: 96,
          marginRight: 96,
        },
        content: [
          {
            type: "paragraph",
            attrs: {},
            content: [],
          },
        ],
      },
    ],
  }
}

export default function Editor() {
  const searchParams = useSearchParams()
  const documentUrl = searchParams.get("documentUrl")

  // Clear global editor content state when component unmounts
  useEffect(() => {
    return () => {
      useEditorStore.getState().clearState()
    }
  }, [])

  const menuActions = <div className="flex items-center"></div>

  const fileName = documentUrl?.split("/").pop().split(".")[0]

  return (
    <div className="flex flex-col h-full relative editor">
      <TiptapEditor fileName={fileName} menuActions={menuActions}>
        {/* <DevTools /> */}
      </TiptapEditor>
      <AIEditNavigation />
    </div>
  )
}
