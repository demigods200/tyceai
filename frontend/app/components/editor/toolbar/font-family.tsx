import { useCurrentEditor, useEditorState } from "@tiptap/react"

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Toggle } from "@/components/ui/toggle"

const fontFamilies = [
  "Andale Mono",
  "Apple Chancery",
  "Aptos",
  "Arial Black",
  "Arial Narrow",
  "Arial Rounded MT Bold",
  "Arial",
  "Arnoldboecklin",
  "Avenir",
  "Avant Garde",
  "Baskerville",
  "Big Caslon",
  "Blippo",
  "Bodoni MT",
  "Book Antiqua",
  "Bookman",
  "Bookman Old Style",
  "Bradley Hand",
  "Brush Script MT",
  "Brush Script Std",
  "Brushstroke",
  "Calibri",
  "Calisto MT",
  "Cambria",
  "Candara",
  "Century Gothic",
  "Chalkduster",
  "Comic Sans MS",
  "Comic Sans",
  "Consolas",
  "Copperplate",
  "Coronet Script",
  "Courier New",
  "Courier",
  "Didot",
  "Florence",
  "Franklin Gothic Medium",
  "Futura",
  "Garamond",
  "Geneva",
  "Georgia",
  "Gill Sans",
  "Goudy Old Style",
  "Helvetica",
  "Hoefler Text",
  "Impact",
  "Inter",
  "Jazz LET",
  "Lucida Bright",
  "Lucida Console",
  "Lucida Sans Typewriter",
  "Lucida Sans",
  "Lucidatypewriter",
  "Luminari",
  "Marker Felt",
  "Monaco",
  "New Century Schoolbook",
  "Noto",
  "Oldtown",
  "Optima",
  "Oswald",
  "Palatino",
  "Papyrus",
  "Parkavenue",
  "Perpetua",
  "Poppins",
  "Rockwell Extra Bold",
  "Rockwell",
  "Segoe UI",
  "Snell Roundhand",
  "Stencil Std",
  "Times New Roman",
  "Trattatello",
  "Trebuchet MS",
  "URW Chancery",
  "Verdana",
  "Zapf Chancery",
]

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

      let fonts = Array.from(
        new Set(
          fontFamilies.concat(
            Array.from(document.fonts.values())
              .map((font) => font.family)
              .filter((family) => !family.startsWith("KaTeX")),
          ),
        ),
      )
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
