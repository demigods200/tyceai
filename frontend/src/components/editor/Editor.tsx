"use client"

import { useEffect } from "react"
import { useSearchParams } from "next/navigation"
import { useEditorStore } from "@/hooks/use-editor-store"

import AIEditNavigation from "./AIEditNavigation"
import TiptapEditor from "./TiptapEditor"

export default function Editor() {
  const searchParams = useSearchParams()
  const documentUrl = searchParams.get("documentUrl")

  // Clear global editor content state when component unmounts
  useEffect(() => {
    return () => {
      useEditorStore.getState().clearState()
    }
  }, [])

  const fileName = documentUrl?.split("/").pop().split(".")[0]

  return (
    <div className="flex flex-col h-full relative editor">
      <TiptapEditor fileName={fileName}>{/* <DevTools /> */}</TiptapEditor>
      <AIEditNavigation />
    </div>
  )
}
