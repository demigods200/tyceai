import { useEffect } from "react"
import { EditorContent, useEditor } from "@tiptap/react"

import { readonlyExtension } from "./tiptapExtension"

type Props = {
  children: string
} & Omit<React.ComponentProps<typeof EditorContent>, "editor">

export default function EditorPreview({ children, ...props }: Props) {
  const editor = useEditor({
    extensions: readonlyExtension,
    editable: false,
    immediatelyRender: false,
    content: children,
    shouldRerenderOnTransaction: false,
  })

  useEffect(() => {
    if (!editor) {
      return
    }
    editor.commands.setContent(children, { emitUpdate: true })
    editor.state.doc.check()
  }, [children])

  return (
    <div className="editor-ui contents [&_table]:w-full">
      <EditorContent className="editor-ui" {...props} editor={editor} />
    </div>
  )
}
