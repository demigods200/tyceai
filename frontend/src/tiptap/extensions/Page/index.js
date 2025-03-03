import { Node } from "@tiptap/core"
import { ReactNodeViewRenderer } from "@tiptap/react"

import Component from "./Component"
import { pageBreakPlugin } from "./page-break-plugin"

const Page = Node.create({
  name: "page",
  group: "page",
  content: "block+",
  topNode: false,
  parseHTML() {
    return [
      {
        tag: "section[data-margin-top]",
      },
    ]
  },
  renderHTML({ HTMLAttributes }) {
    return ["section", HTMLAttributes, 0]
  },
  isolating: true,
  selectable: false,
  addNodeView() {
    return ReactNodeViewRenderer(Component, {
      className: "contents",
    })
  },
  addAttributes() {
    return {
      showGenerated: {
        default: false,
        parseHTML: (element) => element.dataset.showGenerated,
        renderHTML: (attributes) => {
          return {
            "data-show-generated": attributes.showGenerated,
          }
        },
      },
      pageHeight: {
        default: 842 * 1.5
      },
      pageWidth: {
        default: 595 * 1.5
      },
      marginTop: {
        default: 96,
        parseHTML: (element) => element.getAttribute("data-margin-top"),
        renderHTML: (attributes) => {
          return {
            "data-margin-top": attributes.marginTop,
          }
        },
      },
      marginBottom: {
        default: 96,
        parseHTML: (element) => element.getAttribute("data-margin-bottom"),
        renderHTML: (attributes) => {
          return {
            "data-margin-bottom": attributes.marginBottom,
          }
        },
      },
      marginLeft: {
        default: 96,
        parseHTML: (element) => element.getAttribute("data-margin-left"),
        renderHTML: (attributes) => {
          return {
            "data-margin-left": attributes.marginLeft,
          }
        },
      },
      marginRight: {
        default: 96,
        parseHTML: (element) => element.getAttribute("data-margin-right"),
        renderHTML: (attributes) => {
          return {
            "data-margin-right": attributes.marginRight,
          }
        },
      },
    }
  },
  addCommands() {
    return {
      /** @returns {import("@tiptap/core").Command} */
      addNewPage:
        (content = [{ type: "paragraph" }]) =>
          ({ commands, state }) => {
            const pos = state.doc.resolve(state.selection.to).after(1)
            return commands.insertContentAt(pos, {
              type: "page",
              content,
            })
          },
      /** @returns {import("@tiptap/core").Command} */
      deletePage:
        () =>
          ({ commands, state }) => {
            const pos = state.doc.resolve(state.selection.to).before(1)
            const node = state.doc.nodeAt(pos)
            if (node?.content.size === 2) {
              return commands.deleteNode("page")
            }
            return false
          },
      updatePadding:
        (padding) =>
          ({ commands }) => {
            return commands.updateAttributes("page", padding)
          },
    }
  },
  onUpdate() {
    // this.editor.commands.command(({ tr, state, editor, view }) => {
    //   const resolvedPos = state.doc.resolve(state.selection.to)
    //   const node = new NodePos(resolvedPos, editor)
    //   const page = node.closest("page")
    //   const pageElement = node.element.closest("section")
    //   const isLastPage = page.parent.lastChild.pos === page.pos
    //   const isOverflowing = pageElement?.scrollHeight > pageElement?.clientHeight
    //   state.tr.setMeta("isOverflowing", isOverflowing)
    //   state.tr.setMeta("isLastPage", isLastPage)
    //   if (isOverflowing) {
    //     let lastWord
    //     let lastWordFrag
    //     if (node.textContent) {
    //       lastWord = node.textContent.split(" ").pop()
    //       // Delete last overflowing word
    //       // lastWordFrag = node.content.cut(node.content.size - lastWord.length, node.content.size)
    //       tr.split(state.selection.to - lastWord.length, 2)
    //       // node.content = node.content.cut(0, node.content.size - lastWord.length)
    //     } else {
    //       // Delete empty paragraph
    //       tr.split(state.selection.to, 2).scrollIntoView()
    //       // editor.commands.deleteNode(node.name)
    //     }
    //     return
    //     const newNode = { type: "paragraph", content: [{ type: "text", text: lastWord }] }
    //     if (isLastPage) {
    //       if (lastWord) {
    //         // Put the last overflowing word on new page
    //         editor.commands.addNewPage([newNode])
    //       } else {
    //         editor.commands.addNewPage()
    //       }
    //     } else {
    //       const node = PMNode.fromJSON(this.editor.schema, newNode)
    //       page.after.content = page.after.content.addToStart(node)
    //     }
    //   }
    //   return true
    // })
    // return
    // FIXME: fix pasting condition
    // this.editor.commands.command(({ tr, state, editor }) => {
    //   const resolvedPos = state.doc.resolve(state.selection.to)
    //   const node = new NodePos(resolvedPos, editor)
    //   const page = node.closest("page")
    //   const pageElement = node.element?.closest?.("section")
    //   if (!page || !pageElement) {
    //     return true
    //   }
    //   const isLastPage = page.parent.lastChild.pos === page.pos
    //   const isOverflowing = pageElement.scrollHeight > pageElement.clientHeight
    //   if (isOverflowing) {
    //     let lastWord
    //     let lastWordFrag
    //     if (node.textContent) {
    //       lastWord = node.textContent.split(" ").pop()
    //       // Delete last overflowing word
    //       lastWordFrag = node.content.cut(node.content.size - lastWord.length, node.content.size)
    //       node.content = node.content.cut(0, node.content.size - lastWord.length)
    //     } else {
    //       // Delete empty paragraph
    //       editor.commands.deleteNode(node.name)
    //     }
    //     const newNode = { type: "paragraph", content: [{ type: "text", text: lastWord }] }
    //     if (isLastPage) {
    //       if (lastWord) {
    //         // Put the last overflowing word on new page
    //         editor.commands.addNewPage([newNode])
    //       } else {
    //         editor.commands.addNewPage()
    //       }
    //     } else {
    //       const node = PMNode.fromJSON(editor.schema, newNode)
    //       page.after.content = page.after.content.addToStart(node)
    //     }
    //   }
    //   return true
    // })
  },
  addKeyboardShortcuts() {
    return {
      Enter: ({ editor }) => {
        const { state } = editor
        return false
      },
      "Ctrl-Enter": ({ editor }) => {
        return editor.commands.setHardBreak()
      },
      Backspace: ({ editor }) => {
        return editor.commands.deletePage()
      },
    }
  },
  addProseMirrorPlugins() {
    return [pageBreakPlugin(this.editor)]
  },
})

export default Page
