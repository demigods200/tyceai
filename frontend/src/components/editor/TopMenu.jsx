import { useState } from "react"
import { usePathname } from "next/navigation"
import PageSetup from "@/tiptap/extensions/Page/PageSetup"
import { useCurrentEditor } from "@tiptap/react"
import { writeDocx } from "prosemirror-docx"
import { DOMSerializer } from "prosemirror-model"

import {
  Menubar,
  MenubarContent,
  MenubarItem,
  MenubarMenu,
  MenubarSeparator,
  MenubarShortcut,
  MenubarSub,
  MenubarSubContent,
  MenubarSubTrigger,
  MenubarTrigger,
} from "@/components/ui/menubar"
import docxSerializer from "@/lib/docx/serializer"
import { Dialog, DialogContent, DialogTrigger } from "../ui/dialog"
import { Input } from "../ui/input"
import AnchorForm from "./AnchorForm"
import { createNewDocument, getNodePath } from "./utils"

export default function TopMenu({ fileName, onRename, menuActions }) {
  const { editor } = useCurrentEditor()
  const [name, setName] = useState(fileName)
  const pathname = usePathname()

  const serializer = DOMSerializer.fromSchema(editor.schema)

  const getFlattenedDocumentOnSingleLevel = () => {
    if (!editor) return ""

    let map = `<flattened-document-description>
Flattened Document Structure below in the following format:
[json_pointer] NodeBlockType (range: a-b)
where json_pointer is the JSON pointer path to the NodeBlock, NodeBlockType is one of Tiptap/ProseMirror NodeBlock types, and a and b in range is starting and end positions of the Range of ProseMirror's NodeBlock.
</flattened-document-description>
<flattened-document-content>
`

    // Get the page node which is the first child of doc
    const pageNode = editor.state.doc.firstChild

    if (!pageNode) return map

    // Iterate through direct children of the page node
    pageNode.forEach((node, offset) => {
      const absolutePos = 1 + offset
      const from = offset
      const to = offset + node.nodeSize

      let content = ""

      if (node.type.name === "image") {
        content = "[Image Node]"
      } else {
        const temp = document.createElement("div")
        const domFragment = serializer.serializeNode(node)
        temp.appendChild(domFragment)
        content = temp.innerHTML
      }

      // Skip if content is empty or just whitespace
      if (!content.trim()) {
        return
      }

      const jsonPointer = getNodePath(editor.state.doc, node, absolutePos)
      map += `[${jsonPointer}] ${node.type.name} (range: ${from}-${to}):\n${content}\n\n`
    })

    map += `</flattened-document-content>`
    return map
  }

  return (
    <div className="flex flex-col items-start py-2 mx-auto">
      <div className="inline-block">
        <Input
          className="pl-1.5 pr-1 py-1 h-8 w-full text-xl text-ellipsis font-bold focus-visible:ring-0 focus-visible:ring-opacity-0 focus-visible:ring-transparent bg-transparent border-transparent focus:border-1 focus:border-neutral-300 hover:border-1 hover:border-neutral-300"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={(e) => onRename?.(e.target.value)}
        />
        <div className="px-1.5 h-0 invisible font-bold text-xl border border-black max-w-3xl overflow-clip text-ellipsis text-nowrap">
          {name}
        </div>
      </div>
      <div className="flex w-full justify-between">
        <Menubar className="border-0 rounded-none bg-neutral-100">
          <MenubarMenu>
            <MenubarTrigger>File</MenubarTrigger>
            <MenubarContent>
              <MenubarItem onSelect={createNewDocument}>New Document</MenubarItem>
              <MenubarSeparator />
              <MenubarSub>
                <MenubarSubTrigger>Import</MenubarSubTrigger>
                <MenubarSubContent>
                  <MenubarItem className="relative" onSelect={(e) => e.preventDefault()}>
                    <input
                      type="file"
                      accept=".docx"
                      className="absolute inset-0 opacity-0"
                      onChange={async (e) => {
                        const formData = new FormData()
                        formData.set("file", e.target.files.item(0))
                        const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/document/import`, {
                          method: "POST",
                          body: formData,
                        })
                        const data = await response.json()
                        editor.chain().focus().setContent(data.document, true).run()
                        editor.state.doc.check()
                      }}
                    />
                    Microsoft Word (.docx)
                  </MenubarItem>
                  <MenubarItem className="relative" onSelect={(e) => e.preventDefault()}>
                    <input
                      type="file"
                      accept=".json"
                      className="absolute inset-0 opacity-0"
                      onChange={async (e) => {
                        const file = e.target.files.item(0)
                        const content = await file.text()
                        editor.chain().focus().setContent(JSON.parse(content), true).run()
                      }}
                    />
                    Tiptap JSON (.json)
                  </MenubarItem>
                </MenubarSubContent>
              </MenubarSub>
              <MenubarSub>
                <MenubarSubTrigger>Download</MenubarSubTrigger>
                <MenubarSubContent>
                  <MenubarItem
                    onSelect={() => {
                      const doc = docxSerializer(editor.state.doc)
                      writeDocx(doc, (buffer) => {
                        var blob = new Blob([buffer], {
                          type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                        })
                        var link = document.createElement("a")
                        link.href = window.URL.createObjectURL(blob)
                        link.download = name + ".docx"
                        link.click()
                      })
                    }}>
                    Microsoft Word (.docx)
                  </MenubarItem>
                  <MenubarItem
                    onSelect={() => {
                      const content = editor.getJSON()
                      var blob = new Blob([JSON.stringify(content, null, 2)], {
                        type: "application/json",
                      })
                      var link = document.createElement("a")
                      link.href = window.URL.createObjectURL(blob)
                      link.download = name + ".json"
                      link.click()
                    }}>
                    Tiptap JSON (.json)
                  </MenubarItem>
                  {pathname === "/tiptap" && (
                    <MenubarItem
                      onSelect={() => {
                        const flatDoc = getFlattenedDocumentOnSingleLevel()
                        // Download as .txt file
                        const blob = new Blob([flatDoc], { type: "text/plain" })
                        const link = document.createElement("a")
                        link.href = window.URL.createObjectURL(blob)
                        link.download = name + "_structure.txt"
                        link.click()
                      }}>
                      Get Flattened Document (.txt)
                    </MenubarItem>
                  )}
                </MenubarSubContent>
              </MenubarSub>
              <MenubarItem onSelect={() => navigator.share({ url: window.location.toString() }).catch(console.warn)}>
                Share
              </MenubarItem>
              <MenubarSeparator />
              <MenubarItem onSelect={() => print()}>Print</MenubarItem>
              <Dialog>
                <DialogTrigger asChild>
                  <MenubarItem onSelect={(e) => e.preventDefault()}>Page Setup</MenubarItem>
                </DialogTrigger>
                <DialogContent>
                  <PageSetup />
                </DialogContent>
              </Dialog>
            </MenubarContent>
          </MenubarMenu>
          <MenubarMenu>
            <MenubarTrigger>Edit</MenubarTrigger>
            <MenubarContent>
              <MenubarItem disabled={!editor.can().undo()} onSelect={() => editor.chain().focus().undo().run()}>
                Undo <MenubarShortcut>⌘+Z</MenubarShortcut>
              </MenubarItem>
              <MenubarItem disabled={!editor.can().redo()} onSelect={() => editor.chain().focus().redo().run()}>
                Redo <MenubarShortcut>⌘+Shift+Z</MenubarShortcut>
              </MenubarItem>
              <MenubarSeparator />
              <MenubarItem>
                {/* disabled={!editor.can().cut()} onSelect={() => editor.chain().focus().cut().run()}> */}
                Cut <MenubarShortcut>⌘+X</MenubarShortcut>
              </MenubarItem>
              <MenubarItem>
                Copy <MenubarShortcut>⌘+C</MenubarShortcut>
              </MenubarItem>
              <MenubarItem>
                Paste <MenubarShortcut>⌘+V</MenubarShortcut>
              </MenubarItem>
              <MenubarSeparator />
              <MenubarItem onSelect={() => editor.chain().focus().selectAll().run()}>
                Select all <MenubarShortcut>⌘+A</MenubarShortcut>
              </MenubarItem>
              <MenubarSeparator />
              <MenubarItem>
                Find and replace <MenubarShortcut>⌘+F</MenubarShortcut>
              </MenubarItem>
            </MenubarContent>
          </MenubarMenu>
          <MenubarMenu>
            <MenubarTrigger>Insert</MenubarTrigger>
            <MenubarContent>
              <MenubarItem onSelect={() => editor.chain().focus().setHorizontalRule().run()}>
                Horizontal line
              </MenubarItem>
              <Dialog>
                <DialogTrigger asChild>
                  <MenubarItem onSelect={(e) => e.preventDefault()}>Link</MenubarItem>
                </DialogTrigger>
                <DialogContent className="sm:max-w-[425px]">
                  <AnchorForm />
                </DialogContent>
              </Dialog>
              <MenubarSeparator />
              <MenubarItem onSelect={() => editor.chain().focus().addNewPage()}>Page break</MenubarItem>
              <MenubarSeparator />
              <MenubarItem>Print</MenubarItem>
            </MenubarContent>
          </MenubarMenu>
          <MenubarMenu>
            <MenubarTrigger>Format</MenubarTrigger>
            <MenubarContent>
              <MenubarSub>
                <MenubarSubTrigger>Text</MenubarSubTrigger>
                <MenubarSubContent>
                  <MenubarItem onSelect={() => editor.chain().focus().setBold().run()} className="gap-5">
                    Bold
                    <MenubarShortcut>⌘+B</MenubarShortcut>
                  </MenubarItem>
                  <MenubarItem onSelect={() => editor.chain().focus().setItalic().run()} className="gap-5">
                    Italic
                    <MenubarShortcut>⌘+I</MenubarShortcut>
                  </MenubarItem>
                  <MenubarItem onSelect={() => editor.chain().focus().setUnderline().run()} className="gap-5">
                    Underline
                    <MenubarShortcut>⌘+U</MenubarShortcut>
                  </MenubarItem>
                  <MenubarItem onSelect={() => editor.chain().focus().setStrike().run()} className="gap-5">
                    Strike-through
                    <MenubarShortcut>⌘+Shift+S</MenubarShortcut>
                  </MenubarItem>
                  <MenubarItem onSelect={() => editor.chain().focus().setSuperscript().run()} className="gap-5">
                    Superscript
                    <MenubarShortcut>⌘+.</MenubarShortcut>
                  </MenubarItem>
                  <MenubarItem onSelect={() => editor.chain().focus().setSubscript().run()} className="gap-5">
                    Subscript
                    <MenubarShortcut>⌘+,</MenubarShortcut>
                  </MenubarItem>
                </MenubarSubContent>
              </MenubarSub>
              <MenubarSub>
                <MenubarSubTrigger>Paragraph Styles</MenubarSubTrigger>
                <MenubarSubContent>
                  <MenubarItem onSelect={() => editor.chain().focus().setParagraph().run()} className="gap-5">
                    Paragraph
                    <MenubarShortcut>⌘+Opt+0</MenubarShortcut>
                  </MenubarItem>
                  <MenubarItem onSelect={() => editor.chain().focus().setHeading({ level: 1 }).run()} className="gap-5">
                    Heading 1<MenubarShortcut>⌘+Opt+1</MenubarShortcut>
                  </MenubarItem>
                  <MenubarItem onSelect={() => editor.chain().focus().setHeading({ level: 2 }).run()} className="gap-5">
                    Heading 2<MenubarShortcut>⌘+Opt+2</MenubarShortcut>
                  </MenubarItem>
                  <MenubarItem onSelect={() => editor.chain().focus().setHeading({ level: 3 }).run()} className="gap-5">
                    Heading 3<MenubarShortcut>⌘+Opt+3</MenubarShortcut>
                  </MenubarItem>
                  <MenubarItem onSelect={() => editor.chain().focus().setHeading({ level: 4 }).run()} className="gap-5">
                    Heading 4<MenubarShortcut>⌘+Opt+4</MenubarShortcut>
                  </MenubarItem>
                  <MenubarItem onSelect={() => editor.chain().focus().setHeading({ level: 5 }).run()} className="gap-5">
                    Heading 5<MenubarShortcut>⌘+Opt+5</MenubarShortcut>
                  </MenubarItem>
                  <MenubarItem onSelect={() => editor.chain().focus().setHeading({ level: 6 }).run()} className="gap-5">
                    Heading 6<MenubarShortcut>⌘+Opt+6</MenubarShortcut>
                  </MenubarItem>
                </MenubarSubContent>
              </MenubarSub>
              <MenubarSub>
                <MenubarSubTrigger>Alignment</MenubarSubTrigger>
                <MenubarSubContent>
                  <MenubarItem onSelect={() => editor.chain().focus().setTextAlign("left").run()} className="gap-5">
                    Left
                    <MenubarShortcut>⌘+Shift+L</MenubarShortcut>
                  </MenubarItem>
                  <MenubarItem onSelect={() => editor.chain().focus().setTextAlign("center").run()} className="gap-5">
                    Center
                    <MenubarShortcut>⌘+Shift+E</MenubarShortcut>
                  </MenubarItem>
                  <MenubarItem onSelect={() => editor.chain().focus().setTextAlign("right").run()} className="gap-5">
                    Right
                    <MenubarShortcut>⌘+Shift+R</MenubarShortcut>
                  </MenubarItem>
                  <MenubarItem onSelect={() => editor.chain().focus().setTextAlign("justify").run()} className="gap-5">
                    Justify
                    <MenubarShortcut>⌘+Shift+J</MenubarShortcut>
                  </MenubarItem>
                </MenubarSubContent>
              </MenubarSub>
              <MenubarSub>
                <MenubarSubTrigger>Bullet and numbering</MenubarSubTrigger>
                <MenubarSubContent>
                  <MenubarItem onSelect={() => editor.chain().focus().toggleOrderedList().run()} className="gap-5">
                    Ordered List
                    <MenubarShortcut>⌘+Shift+7</MenubarShortcut>
                  </MenubarItem>
                  <MenubarItem onSelect={() => editor.chain().focus().toggleBulletList().run()} className="gap-5">
                    Bullet List
                    <MenubarShortcut>⌘+Shift+8</MenubarShortcut>
                  </MenubarItem>
                </MenubarSubContent>
              </MenubarSub>
              <MenubarSeparator />
              <MenubarItem onSelect={() => editor.chain().focus().unsetAllMarks().run()}>Clear formatting</MenubarItem>
            </MenubarContent>
          </MenubarMenu>
        </Menubar>
        {menuActions}
      </div>
    </div>
  )
}
