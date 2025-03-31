"use client"

import { useEffect, useRef } from "react"
import { useCurrentEditor } from "@tiptap/react"

import applyDevTools from "prosemirror-dev-tools"

/**
 * A component that applies ProseMirror Dev Tools only in development environment.
 * It renders nothing itself.
 */
export function DevTools() {
  const { editor } = useCurrentEditor()
  const appliedRef = useRef(false)

  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      process.env.NODE_ENV === "development" &&
      editor?.view &&
      !appliedRef.current // so that applyDevTools is only called once
    ) {
      console.log("Applying ProseMirror DevTools...")
      applyDevTools(editor.view)
      appliedRef.current = true
    }
  }, [editor])

  return null
}
