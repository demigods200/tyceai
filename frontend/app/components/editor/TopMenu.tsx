import { useState } from "react"
import useDocument from "@/hooks/use-document"
import useWorkspace from "@/hooks/use-workspace"
import { useTabStore } from "@/stores/workspace-store"
import PageSetup from "@/tiptap/extensions/Page/PageSetup"
import { IconCircleX, IconLoader2 } from "@tabler/icons-react"
import { type JSONContent } from "@tiptap/core"
import { useCurrentEditor, useEditorState } from "@tiptap/react"
import { writeDocx } from "prosemirror-docx"

import TableControls from "@/components/editor/table-controls"
import CopyDialog from "@/components/file-manager/copy-dialog"
import KnowledgeBaseSelector from "@/components/file-manager/knowledge-base-selector"
import MoveSelector from "@/components/file-manager/move-selector"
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
import exportToDocx from "@/lib/docx/serializer"
import { TyceFile } from "@/lib/fileUtils"
import apiClient from "@/lib/ky"
import { Dialog, DialogContent, DialogTrigger } from "../ui/dialog"
import LinkForm from "./LinkForm"
import TableGrid from "./table-grid"

export default function TopMenu() {
  const { editor } = useCurrentEditor()
  const { documentStatus } = useDocument()
  const [open, setOpen] = useState(false)
  const [showCopyDialog, setShowCopyDialog] = useState(false)
  const [showMoveDialog, setShowMoveDialog] = useState(false)
  const { openTab } = useWorkspace()
  const currentTab = useTabStore((store) => store.currentTab)
  const setDocumentMeta = useTabStore((store) => store.setDocumentMeta)

  if (!editor) {
    return null
  }

  const fileName = currentTab?.metadata?.virtualPath?.split("/").at(-1) ?? `New Document.${TyceFile.Document}`
  const readonly = currentTab?.readonly

  return (
    <div className="flex flex-col items-start pt-0 w-full bg-white">
      {["loading", "error"].includes(documentStatus?.status ?? "") ? (
        <div
          className="flex items-center justify-center outline-0 absolute inset-0 h-full bg-black/30 z-20 animate-in fade-in fill-mode-both delay-100"
          aria-describedby="">
          <div className="absolute inset-0" />
          <p className="flex gap-2 p-4 justify-center items-centers ring-0 bg-white max-w-max rounded-lg">
            {documentStatus?.status === "loading" && <IconLoader2 className="animate-spin" />}
            {documentStatus?.status === "error" && <IconCircleX />}
            {documentStatus?.message}
          </p>
        </div>
      ) : null}

      <div className="flex w-full justify-between">
        <Menubar className="border-0 rounded-none bg-inherit py-0">
          <MenubarMenu>
            <MenubarTrigger className="font-normal">File</MenubarTrigger>
            <MenubarContent>
              <MenubarItem onSelect={() => openTab()}>New</MenubarItem>
              <MenubarItem onSelect={() => setOpen(true)}>Open</MenubarItem>
              <MenubarItem disabled={readonly || !currentTab?.documentId} onSelect={() => setShowCopyDialog(true)}>
                Make A Copy
              </MenubarItem>
              <MenubarSeparator />
              <MenubarItem
                disabled={readonly}
                onSelect={() => document.dispatchEvent(new CustomEvent("onrenamestart"))}>
                Rename
              </MenubarItem>
              <MenubarItem disabled={readonly || !currentTab?.documentId} onSelect={() => setShowMoveDialog(true)}>
                Move
              </MenubarItem>
              <MenubarSeparator />
              <MenubarSub>
                <MenubarSubTrigger disabled={readonly}>Import</MenubarSubTrigger>
                <MenubarSubContent>
                  <MenubarItem className="relative" disabled={readonly} onSelect={(e) => e.preventDefault()}>
                    <input
                      type="file"
                      accept=".docx"
                      title=""
                      disabled={readonly}
                      className="absolute inset-0 opacity-0 file:cursor-pointer"
                      onChange={async (e) => {
                        const formData = new FormData()
                        const blob = e.target.files?.item(0)
                        if (!blob) {
                          return
                        }
                        formData.set("file", blob)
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
                  <MenubarItem className="relative" disabled={readonly} onSelect={(e) => e.preventDefault()}>
                    <input
                      type="file"
                      accept={`.${TyceFile.Document}`}
                      className="absolute inset-0 opacity-0 file:cursor-pointer"
                      title=""
                      disabled={readonly}
                      onChange={async (e) => {
                        const file = e.target.files?.item(0)
                        if (!file) {
                          return
                        }
                        const content = await file.text()
                        editor.chain().focus().setContent(JSON.parse(content), true).run()
                      }}
                    />
                    Tyce Doc (.{TyceFile.Document})
                  </MenubarItem>
                  <MenubarItem className="relative" disabled={readonly} onSelect={(e) => e.preventDefault()}>
                    <input
                      type="file"
                      accept=".html,.htm"
                      className="absolute inset-0 opacity-0 file:cursor-pointer"
                      title=""
                      disabled={readonly}
                      onChange={async (e) => {
                        const file = e.target.files?.item(0)
                        if (!file) {
                          return
                        }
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
                      const doc = exportToDocx(editor.state.doc)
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
                  {import.meta.env.DEV && (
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
                  <MenubarItem disabled={readonly} onSelect={(e) => e.preventDefault()}>
                    Page Setup
                  </MenubarItem>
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
              <UndoMenuItem readonly={readonly} />
              <RedoMenuItem readonly={readonly} />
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
              <MenubarItem disabled={readonly} onSelect={() => editor.commands.showSearch()}>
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
              <MenubarSub>
                <MenubarSubTrigger disabled={readonly}>Table</MenubarSubTrigger>
                <MenubarSubContent className="rounded-md">
                  <TableGrid onSelect={(rows, cols) => editor?.chain().focus().insertTable({ rows, cols }).run()} />
                </MenubarSubContent>
              </MenubarSub>
              <MenubarItem disabled={readonly} onSelect={() => editor.chain().focus().setHorizontalRule().run()}>
                Horizontal line
              </MenubarItem>
              <LinkMenuItem readonly={readonly} />
            </MenubarContent>
          </MenubarMenu>

          <MenubarMenu>
            <MenubarTrigger className="font-normal">Format</MenubarTrigger>
            <MenubarContent>
              <MenubarSub>
                <MenubarSubTrigger disabled={readonly}>Text</MenubarSubTrigger>
                <MenubarSubContent>
                  <MenubarItem
                    disabled={readonly}
                    onSelect={() => editor.chain().focus().setBold().run()}
                    className="gap-5">
                    Bold
                    <MenubarShortcut>⌘+B</MenubarShortcut>
                  </MenubarItem>
                  <MenubarItem
                    disabled={readonly}
                    onSelect={() => editor.chain().focus().setItalic().run()}
                    className="gap-5">
                    Italic
                    <MenubarShortcut>⌘+I</MenubarShortcut>
                  </MenubarItem>
                  <MenubarItem
                    disabled={readonly}
                    onSelect={() => editor.chain().focus().setUnderline().run()}
                    className="gap-5">
                    Underline
                    <MenubarShortcut>⌘+U</MenubarShortcut>
                  </MenubarItem>
                  <MenubarItem
                    disabled={readonly}
                    onSelect={() => editor.chain().focus().setStrike().run()}
                    className="gap-5">
                    Strike-through
                    <MenubarShortcut>⌘+Shift+S</MenubarShortcut>
                  </MenubarItem>
                  <MenubarItem
                    disabled={readonly}
                    onSelect={() => editor.chain().focus().setSuperscript().run()}
                    className="gap-5">
                    Superscript
                    <MenubarShortcut>⌘+.</MenubarShortcut>
                  </MenubarItem>
                  <MenubarItem
                    disabled={readonly}
                    onSelect={() => editor.chain().focus().setSubscript().run()}
                    className="gap-5">
                    Subscript
                    <MenubarShortcut>⌘+,</MenubarShortcut>
                  </MenubarItem>
                </MenubarSubContent>
              </MenubarSub>
              <MenubarSub>
                <MenubarSubTrigger disabled={readonly}>Paragraph Styles</MenubarSubTrigger>
                <MenubarSubContent>
                  <MenubarItem
                    disabled={readonly}
                    onSelect={() => editor.chain().focus().setParagraph().run()}
                    className="gap-5">
                    Paragraph
                    <MenubarShortcut>⌘+Opt+0</MenubarShortcut>
                  </MenubarItem>
                  <MenubarItem
                    disabled={readonly}
                    onSelect={() => editor.chain().focus().setHeading({ level: 1 }).run()}
                    className="gap-5">
                    Heading 1<MenubarShortcut>⌘+Opt+1</MenubarShortcut>
                  </MenubarItem>
                  <MenubarItem
                    disabled={readonly}
                    onSelect={() => editor.chain().focus().setHeading({ level: 2 }).run()}
                    className="gap-5">
                    Heading 2<MenubarShortcut>⌘+Opt+2</MenubarShortcut>
                  </MenubarItem>
                  <MenubarItem
                    disabled={readonly}
                    onSelect={() => editor.chain().focus().setHeading({ level: 3 }).run()}
                    className="gap-5">
                    Heading 3<MenubarShortcut>⌘+Opt+3</MenubarShortcut>
                  </MenubarItem>
                  <MenubarItem
                    disabled={readonly}
                    onSelect={() => editor.chain().focus().setHeading({ level: 4 }).run()}
                    className="gap-5">
                    Heading 4<MenubarShortcut>⌘+Opt+4</MenubarShortcut>
                  </MenubarItem>
                  <MenubarItem
                    disabled={readonly}
                    onSelect={() => editor.chain().focus().setHeading({ level: 5 }).run()}
                    className="gap-5">
                    Heading 5<MenubarShortcut>⌘+Opt+5</MenubarShortcut>
                  </MenubarItem>
                  <MenubarItem
                    disabled={readonly}
                    onSelect={() => editor.chain().focus().setHeading({ level: 6 }).run()}
                    className="gap-5">
                    Heading 6<MenubarShortcut>⌘+Opt+6</MenubarShortcut>
                  </MenubarItem>
                </MenubarSubContent>
              </MenubarSub>
              <MenubarSub>
                <MenubarSubTrigger disabled={readonly}>Alignment</MenubarSubTrigger>
                <MenubarSubContent>
                  <MenubarItem
                    disabled={readonly}
                    onSelect={() => editor.chain().focus().setTextAlign("left").run()}
                    className="gap-5">
                    Left
                    <MenubarShortcut>⌘+Shift+L</MenubarShortcut>
                  </MenubarItem>
                  <MenubarItem
                    disabled={readonly}
                    onSelect={() => editor.chain().focus().setTextAlign("center").run()}
                    className="gap-5">
                    Center
                    <MenubarShortcut>⌘+Shift+E</MenubarShortcut>
                  </MenubarItem>
                  <MenubarItem
                    disabled={readonly}
                    onSelect={() => editor.chain().focus().setTextAlign("right").run()}
                    className="gap-5">
                    Right
                    <MenubarShortcut>⌘+Shift+R</MenubarShortcut>
                  </MenubarItem>
                  <MenubarItem
                    disabled={readonly}
                    onSelect={() => editor.chain().focus().setTextAlign("justify").run()}
                    className="gap-5">
                    Justify
                    <MenubarShortcut>⌘+Shift+J</MenubarShortcut>
                  </MenubarItem>
                </MenubarSubContent>
              </MenubarSub>
              <MenubarSub>
                <MenubarSubTrigger disabled={readonly}>Bullet and numbering</MenubarSubTrigger>
                <MenubarSubContent>
                  <MenubarItem
                    disabled={readonly}
                    onSelect={() => editor.chain().focus().toggleOrderedList().run()}
                    className="gap-5">
                    Ordered List
                    <MenubarShortcut>⌘+Shift+7</MenubarShortcut>
                  </MenubarItem>
                  <MenubarItem
                    disabled={readonly}
                    onSelect={() => editor.chain().focus().toggleBulletList().run()}
                    className="gap-5">
                    Bullet List
                    <MenubarShortcut>⌘+Shift+8</MenubarShortcut>
                  </MenubarItem>
                </MenubarSubContent>
              </MenubarSub>
              <TableSubMenu readonly={readonly} />
              <MenubarSeparator />
              <MenubarItem disabled={readonly} onSelect={() => editor.chain().focus().unsetAllMarks().run()}>
                Clear formatting
              </MenubarItem>
            </MenubarContent>
          </MenubarMenu>
        </Menubar>
      </div>
      <KnowledgeBaseSelector
        open={open}
        onOpenChange={setOpen}
        convertDocx
        selectionMode="files"
        onPick={(selectedFiles) => {
          const documentId = selectedFiles?.at(0)?.documentId
          if (!documentId) {
            return
          }
          openTab({ documentId, inPlace: true })
          setOpen(false)
        }}
      />
      <CopyDialog
        open={showCopyDialog}
        documentId={currentTab?.documentId}
        currentName={fileName}
        currentPath={currentTab?.metadata?.virtualPath?.split("/").slice(0, -1) ?? []}
        onPopoverClose={(documentId?: string) => {
          documentId && openTab({ documentId })
          setShowCopyDialog(false)
        }}>
        <div />
      </CopyDialog>
      <MoveSelector
        open={showMoveDialog}
        sourceFiles={[
          {
            documentId: currentTab?.documentId ?? "",
            name: fileName,
            path: currentTab?.metadata?.virtualPath ?? "",
            isFolder: currentTab?.metadata?.isFolder ?? false,
            uploadDate: "",
            size: "0",
            isIngested: null,
          },
        ]}
        onMove={(path?: string) => {
          if (!path || !currentTab?.metadata) {
            setShowMoveDialog(false)
            return
          }
          const newVirtualPath = `${path}/${fileName}`
          setDocumentMeta(currentTab.documentId, { ...currentTab.metadata, virtualPath: newVirtualPath })
          setShowMoveDialog(false)
        }}
        onOpenChange={() => setShowMoveDialog(false)}>
        <div />
      </MoveSelector>
    </div>
  )
}

function TableSubMenu({ readonly = false }: { readonly?: boolean }) {
  const { editor } = useCurrentEditor()
  const isTable =
    useEditorState({
      editor,
      selector({ editor }) {
        return editor?.isActive("table")
      },
    }) ?? false

  return (
    <MenubarSub>
      <MenubarSubTrigger disabled={!isTable || readonly}>Table</MenubarSubTrigger>
      <MenubarSubContent>
        <TableControls location="menu-bar" />
      </MenubarSubContent>
    </MenubarSub>
  )
}

function UndoMenuItem({ readonly = false }: { readonly?: boolean }) {
  const { editor } = useCurrentEditor()
  const canUndo = useEditorState({
    editor,
    selector: ({ editor }) => editor?.can().undo(),
  })

  return (
    <MenubarItem disabled={!canUndo || readonly} onSelect={() => editor?.chain().focus().undo().run()}>
      Undo <MenubarShortcut>⌘+Z</MenubarShortcut>
    </MenubarItem>
  )
}

function RedoMenuItem({ readonly = false }: { readonly?: boolean }) {
  const { editor } = useCurrentEditor()
  const canRedo = useEditorState({
    editor,
    selector: ({ editor }) => editor?.can().redo(),
  })

  return (
    <MenubarItem disabled={!canRedo || readonly} onSelect={() => editor?.chain().focus().redo().run()}>
      Redo <MenubarShortcut>⌘+Shift+Z</MenubarShortcut>
    </MenubarItem>
  )
}

function LinkMenuItem({ readonly = false }: { readonly?: boolean }) {
  const { editor } = useCurrentEditor()
  const [isLinkDialogOpen, setIsLinkDialogOpen] = useState(false)
  const isLink = useEditorState({
    editor,
    selector: ({ editor }) => editor?.isActive("link"),
  })

  return (
    <Dialog open={isLinkDialogOpen} onOpenChange={setIsLinkDialogOpen}>
      <MenubarItem
        disabled={readonly}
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
        {isLink ? "Unlink" : "Link"}
      </MenubarItem>
      <DialogContent className="sm:max-w-[425px]">
        <LinkForm />
      </DialogContent>
    </Dialog>
  )
}
