import { useCurrentEditor } from "@tiptap/react"

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ToggleGroupItem } from "../ui/toggle-group"

const fontFamilies = [
  "Andale Mono",
  "Apple Chancery",
  "Aptos",
  "Arial Black",
  "Arial Narrow",
  "Arial Rounded MT Bold",
  "Arial",
  "Arnoldboecklin",
  "Avant Garde",
  "Baskerville",
  "Big Caslon",
  "Blippo",
  "Bodoni MT",
  "Book Antiqua",
  "Bookman",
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
  "Palatino",
  "Papyrus",
  "Parkavenue",
  "Perpetua",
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

export default function FontFamilySelector() {
  const { editor } = useCurrentEditor()
  const selectedFont =
    editor.getAttributes("textStyle")?.fontFamily ||
    editor.getAttributes("paragraph")?.fontFamily ||
    editor.getAttributes("listItem")?.fontFamily ||
    "Times New Roman"

  return (
    <Select
      value={selectedFont.split(",").at(0)}
      onValueChange={(fontFamily) => {
        editor.chain().focus().setFontFamily(fontFamily).run()
      }}>
      <ToggleGroupItem
        size="sm"
        value="font-family"
        aria-label="font-family"
        className="w-[160px] !ring-transparent !ring-offset-transparent"
        style={{ fontFamily: selectedFont }}
        asChild>
        <SelectTrigger className="h-9 border-0 [&>span]:text-start [&>span]:w-full">
          <SelectValue />
        </SelectTrigger>
      </ToggleGroupItem>
      <SelectContent>
        {fontFamilies.map((font) => (
          <SelectItem key={font} value={font} style={{ fontFamily: font }}>
            {font}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
