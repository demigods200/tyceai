"use client"

import { useState } from "react"

import { useEditorContext } from "./TiptapEditor"

export default function ContentPreview() {
  const editor = useEditorContext()
  const [content, setContent] = useState(editor?.getJSON())

  editor?.on("update", () => {
    setContent(editor.getJSON())
  })

  return <pre className="max-h-full overflow-scroll">{JSON.stringify(content, null, 2)}</pre>
}
