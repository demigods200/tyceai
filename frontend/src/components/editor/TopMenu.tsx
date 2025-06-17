import { KeyboardEventHandler, useEffect, useRef, useState } from "react"
import { useSearchParams } from "next/navigation"
import useDocument from "@/hooks/use-document"
import useTabs from "@/hooks/use-tabs"
import PageSetup from "@/tiptap/extensions/Page/PageSetup"
import { TooltipPortal } from "@radix-ui/react-tooltip"
import { IconCircleX, IconCloudCheck, IconLoader2, IconRefresh } from "@tabler/icons-react"
import { useCurrentEditor, type JSONContent } from "@tiptap/react"
import { writeDocx } from "prosemirror-docx"
import { toast } from "sonner"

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
import { getFormattedHTML } from "@/lib/aiEditUtils"
import docxSerializer from "@/lib/docx/serializer"
import { TyceFile } from "@/lib/fileUtils"
import apiClient from "@/lib/ky"
import { getTableControls } from "@/lib/tiptap"
import { Button } from "../ui/button"
import { Dialog, DialogContent, DialogTrigger } from "../ui/dialog"
import { Input } from "../ui/input"
import { Tabs, TabsList, TabsTrigger } from "../ui/tabs"
import { Tooltip, TooltipContent, TooltipTrigger } from "../ui/tooltip"
import LinkForm from "./LinkForm"
import { createNewDocument } from "./utils"

export default function TopMenu({ fileName }: { fileName?: string }) {
  const { editor } = useCurrentEditor()
  const [inputValue, setInputValue] = useState(fileName ?? "New Document")
  const [isLinkDialogOpen, setIsLinkDialogOpen] = useState(false)
  const searchParams = useSearchParams()
  const documentUrl = searchParams.get("documentUrl")
  const { documentStatus, renameDocument, isSaving, lastSaved } = useDocument(documentUrl)
  let { tabs, currentTab, closeTab, switchTab } = useTabs()
  const inputRef = useRef(null)

  const handleRenameConfirm = () => {
    if (inputValue === fileName) {
      return
    }
    if (inputValue === "") {
      setInputValue(fileName)
      toast.error("Document name cannot be empty")
      return
    }
    renameDocument(inputValue)
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault()
      inputRef.current?.blur()
    } else if (e.key === "Escape") {
      setInputValue(fileName)
      inputRef.current?.blur()
    }
  }

  useEffect(() => {
    setInputValue(fileName ?? "New Document")
  }, [fileName])

  const tableControls = getTableControls(editor)

  if (!documentUrl) {
    tabs = tabs.concat("New Document.tc")
  }

  return (
    <div className="flex flex-col items-start pt-0 w-full bg-white">
      <div className="flex gap-2 items-center px-2">
        <div className="grid max-w-min min-w-0 hidden">
          <span className="invisible h-8 px-2.5 py-1.5 col-1 row-1 text-lg font-normal leading-snug text-nowrap whitespace-pre">
            {inputValue?.slice(0, 30)}
          </span>
          <Input
            ref={inputRef}
            className="col-1 row-1 h-8 px-2 text-lg text-ellipsis font-normal leading-snug focus-visible:ring-0 focus-visible:ring-opacity-0 focus-visible:ring-transparent bg-inherit border-transparent focus:border-1 focus:border-neutral-300 hover:border-1 hover:border-neutral-300"
            value={inputValue}
            title={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onBlur={handleRenameConfirm}
            onKeyDown={handleKeyDown}
            aria-label="Document name"
          />
        </div>
        <Tabs value={currentTab ?? "New Document.tc"} onValueChange={switchTab}>
          <TabsList>
            {tabs.map((tab) => (
              <TabsTrigger
                key={tab}
                className="text-sm gap-2 py-1 mt-1 ml-1 select-none min-w-32 justify-between"
                value={tab}
                asChild>
                <div>
                  {tab.split("/").at(-1)}
                  {tabs.length > 1 && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-4"
                      onClick={(e) => {
                        e.stopPropagation()
                        closeTab(tab)
                      }}>
                      <IconCircleX />
                    </Button>
                  )}
                </div>
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        {["opening", "error"].includes(documentStatus?.status) ? (
          <div
            className="flex items-center justify-center outline-0 absolute inset-0 h-full bg-black/30 z-20"
            aria-describedby="">
            <div className="absolute inset-0" />
            <p className="flex gap-2 p-4 justify-center items-centers ring-0 bg-white max-w-max rounded-lg">
              {documentStatus.status === "opening" && <IconLoader2 className="animate-spin" />}
              {documentStatus.status === "error" && <IconCircleX />}
              {documentStatus.message}
            </p>
          </div>
        ) : isSaving ? (
          <IconRefresh className="animate-spin size-5 direction-reverse" />
        ) : documentUrl ? (
          <Tooltip>
            <TooltipTrigger>
              <IconCloudCheck className="size-5" />
            </TooltipTrigger>
            <TooltipPortal>
              <TooltipContent side="right">Last saved {lastSaved}</TooltipContent>
            </TooltipPortal>
          </Tooltip>
        ) : null}
      </div>

      <div className="flex w-full justify-between pl-1">
        <Menubar className="border-0 rounded-none bg-inherit">
          <MenubarMenu>
            <MenubarTrigger className="font-normal">File</MenubarTrigger>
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
                      className="absolute inset-0 opacity-0 file:cursor-pointer"
                      onChange={async (e) => {
                        const formData = new FormData()
                        formData.set("file", e.target.files.item(0))
                        const data = await apiClient
                          .post("document/import", {
                            body: formData,
                          })
                          .json<{ document: JSONContent }>()
                        editor.chain().focus().setContent(data.document, true).run()
                        editor.state.doc.check()
                      }}
                    />
                    Microsoft Word (.docx)
                  </MenubarItem>
                  <MenubarItem className="relative" onSelect={(e) => e.preventDefault()}>
                    <input
                      type="file"
                      accept={`.${TyceFile.Document}`}
                      className="absolute inset-0 opacity-0 file:cursor-pointer"
                      onChange={async (e) => {
                        const file = e.target.files.item(0)
                        const content = await file.text()
                        editor.chain().focus().setContent(JSON.parse(content), true).run()
                      }}
                    />
                    Tyce Doc (.{TyceFile.Document})
                  </MenubarItem>
                  <MenubarItem className="relative" onSelect={(e) => e.preventDefault()}>
                    <input
                      type="file"
                      accept=".html,.htm"
                      className="absolute inset-0 opacity-0 file:cursor-pointer"
                      onChange={async (e) => {
                        const file = e.target.files.item(0)
                        const content = await file.text()
                        editor.chain().focus().setContent(content, true).run()
                      }}
                    />
                    HTML (.html)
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
                        const blob = new Blob([buffer], {
                          type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                        })
                        const link = document.createElement("a")
                        link.href = window.URL.createObjectURL(blob)
                        link.download = fileName.split(".")[0] + ".docx"
                        link.click()
                      })
                    }}>
                    Microsoft Word (.docx)
                  </MenubarItem>
                  {process.env.NODE_ENV === "development" && (
                    <>
                      <MenubarItem
                        onSelect={() => {
                          const content = editor.getJSON()
                          const blob = new Blob([JSON.stringify(content, null, 2)], {
                            type: "application/json",
                          })
                          const link = document.createElement("a")
                          link.href = window.URL.createObjectURL(blob)
                          link.download = fileName
                          link.click()
                        }}>
                        Tyce Doc (.{TyceFile.Document})
                      </MenubarItem>
                      <MenubarItem
                        onSelect={() => {
                          const flatDoc = getFormattedHTML(editor)
                          const blob = new Blob([flatDoc], { type: "text/html" })
                          const link = document.createElement("a")
                          link.href = window.URL.createObjectURL(blob)
                          link.download = `${fileName.split(".")[0]}_flat_structure.html`
                          link.click()
                        }}>
                        Get Flattened Document (.html)
                      </MenubarItem>
                    </>
                  )}
                </MenubarSubContent>
              </MenubarSub>
              <Dialog>
                <DialogTrigger asChild>
                  <MenubarItem onSelect={(e) => e.preventDefault()}>Page Setup</MenubarItem>
                </DialogTrigger>
                <DialogContent aria-describedby={undefined}>
                  <PageSetup />
                </DialogContent>
              </Dialog>
            </MenubarContent>
          </MenubarMenu>

          <MenubarMenu>
            <MenubarTrigger className="font-normal">Edit</MenubarTrigger>
            <MenubarContent>
              <MenubarItem disabled={!editor.can().undo()} onSelect={() => editor.chain().focus().undo().run()}>
                Undo <MenubarShortcut>⌘+Z</MenubarShortcut>
              </MenubarItem>
              <MenubarItem disabled={!editor.can().redo()} onSelect={() => editor.chain().focus().redo().run()}>
                Redo <MenubarShortcut>⌘+Shift+Z</MenubarShortcut>
              </MenubarItem>
              <MenubarSeparator />
              <MenubarItem disabled>
                Cut <MenubarShortcut>⌘+X</MenubarShortcut>
              </MenubarItem>
              <MenubarItem disabled>
                Copy <MenubarShortcut>⌘+C</MenubarShortcut>
              </MenubarItem>
              <MenubarItem disabled>
                Paste <MenubarShortcut>⌘+V</MenubarShortcut>
              </MenubarItem>
              <MenubarSeparator />
              <MenubarItem onSelect={() => editor.chain().focus().selectAll().run()}>
                Select all <MenubarShortcut>⌘+A</MenubarShortcut>
              </MenubarItem>
              <MenubarSeparator />
              <MenubarItem disabled>
                Find and replace <MenubarShortcut>⌘+F</MenubarShortcut>
              </MenubarItem>
            </MenubarContent>
          </MenubarMenu>

          <MenubarMenu>
            <MenubarTrigger className="font-normal">View</MenubarTrigger>
            <MenubarContent>
              <MenubarItem disabled>Full Screen</MenubarItem>
            </MenubarContent>
          </MenubarMenu>

          <MenubarMenu>
            <MenubarTrigger className="font-normal">Insert</MenubarTrigger>
            <MenubarContent>
              <MenubarItem onSelect={() => editor.chain().focus().setHorizontalRule().run()}>
                Horizontal line
              </MenubarItem>
              <Dialog open={isLinkDialogOpen} onOpenChange={setIsLinkDialogOpen}>
                <MenubarItem
                  onSelect={(e) => {
                    e.preventDefault()
                    if (!editor) return

                    if (editor.isActive("link")) {
                      editor.chain().focus().unsetLink().run()
                      setIsLinkDialogOpen(false)
                    } else {
                      setIsLinkDialogOpen(true)
                    }
                  }}>
                  {editor?.isActive("link") ? "Unlink" : "Link"}
                </MenubarItem>
                <DialogContent className="sm:max-w-[425px]">
                  <LinkForm />
                </DialogContent>
              </Dialog>
            </MenubarContent>
          </MenubarMenu>

          <MenubarMenu>
            <MenubarTrigger className="font-normal">Format</MenubarTrigger>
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
              <MenubarSub>
                <MenubarSubTrigger disabled={!editor.isActive("table")}>Table</MenubarSubTrigger>
                <MenubarSubContent>
                  {tableControls.map((control, index) =>
                    control ? (
                      <MenubarItem
                        key={control.label}
                        onSelect={control.onClick}
                        inset={!control.icon}
                        className="gap-2">
                        {control.icon}
                        {control.label}
                      </MenubarItem>
                    ) : (
                      <MenubarSeparator key={index} />
                    ),
                  )}
                </MenubarSubContent>
              </MenubarSub>
              <MenubarSeparator />
              <MenubarItem onSelect={() => editor.chain().focus().unsetAllMarks().run()}>Clear formatting</MenubarItem>
            </MenubarContent>
          </MenubarMenu>
        </Menubar>
      </div>
    </div>
  )
}
