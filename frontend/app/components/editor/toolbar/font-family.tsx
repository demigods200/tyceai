import { fontLoaderPluginKey } from "@/tiptap/extensions/CustomFontFamily/plugin"
import { useCurrentEditor, useEditorState } from "@tiptap/react"

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Toggle } from "@/components/ui/toggle"

export default function FontFamily() {
  const { editor } = useCurrentEditor()

  if (!editor) {
    return null
  }

  const { activeFont, fonts } = useEditorState({
    editor,
    selector: ({ editor }) => {
      const font: string =
        editor.getAttributes("textStyle")?.fontFamily ||
        editor.getAttributes("paragraph")?.fontFamily ||
        editor.getAttributes("heading")?.fontFamily ||
        editor.getAttributes("listItem")?.fontFamily ||
        "Arial"
      // trim '"' from both sides
      let start = 0,
        end = undefined
      if (font[0] === '"') {
        start = 1
      }
      if (font.endsWith('"')) {
        end = -1
      }

      let fonts = fontLoaderPluginKey.getState(editor.state)?.map((font) => font.font) ?? []
      return {
        activeFont: font.slice(start, end),
        fonts: fonts.toSorted((a, b) => a.localeCompare(b)),
      }
    },
  })

  return (
    <Select
      value={activeFont.split(",").at(0)}
      onValueChange={(fontFamily) => {
        editor.chain().focus().setFontFamily(fontFamily).run()
      }}>
      <Toggle
        size="sm"
        value="font-family"
        aria-label="Set Font Family"
        pressed={false}
        className="w-[160px] !ring-transparent !ring-offset-transparent"
        style={{ fontFamily: activeFont }}
        asChild>
        <SelectTrigger className="border-0 [&>span]:text-start [&>span]:w-full aria-expanded:bg-neutral-100">
          <SelectValue />
        </SelectTrigger>
      </Toggle>
      <SelectContent>
        {fonts.map((font) => (
          <SelectItem key={font} value={font} style={{ fontFamily: font }}>
            {font}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
