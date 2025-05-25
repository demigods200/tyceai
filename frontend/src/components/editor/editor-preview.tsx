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
  })

  return <EditorContent {...props} editor={editor} />
}
