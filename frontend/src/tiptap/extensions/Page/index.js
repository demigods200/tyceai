import { Node, NodePos } from "@tiptap/core"
import { Node as PMNode, Schema } from "@tiptap/pm/model"
import { Plugin } from "@tiptap/pm/state"
import { ReactNodeViewRenderer } from "@tiptap/react"

import Component from "./Component"

const Page = Node.create({
  name: "page",
  group: "page",
  content: "block+",
  topNode: true,
  parseHTML() {
    return [
      {
        tag: "section",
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
      attrs: {
        left: "10",
        right: "100",
      },
    })
  },
  addAttributes() {
    return {
      paddingTop: {
        default: "20",
        parseHTML: (element) => element.getAttribute("data-padding-top"),
        renderHTML: (attributes) => {
          return {
            "data-padding-top": attributes.paddingTop,
          }
        },
      },
      paddingBottom: {
        default: "20",
        parseHTML: (element) => element.getAttribute("data-padding-bottom"),
        renderHTML: (attributes) => {
          return {
            "data-padding-bottom": attributes.paddingBottom,
          }
        },
      },
      paddingLeft: {
        default: "20",
        parseHTML: (element) => element.getAttribute("data-padding-left"),
        renderHTML: (attributes) => {
          return {
            "data-padding-left": attributes.paddingLeft,
          }
        },
      },
      paddingRight: {
        default: "20",
        parseHTML: (element) => element.getAttribute("data-padding-right"),
        renderHTML: (attributes) => {
          return {
            "data-padding-right": attributes.paddingRight,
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
        return editor.commands.addNewPage()
      },
      Backspace: ({ editor }) => {
        return editor.commands.deletePage()
      },
    }
  },
  // addProseMirrorPlugins() {
  //   return [
  //     new Plugin({
  //       appendTransaction([transaction], oldState, state) {
  //         const isLastPage = transaction?.getMeta("isLastPage")
  //         const isOverflowing = transaction?.getMeta("isOverflowing")
  //         console.log(transaction.getMeta("foo"))
  //         console.log(state.tr.getMeta("foo"))
  //         if (isOverflowing) {
  //           if (isLastPage) {
  //             return state.tr.split(state.selection.to, 2)
  //           } else {
  //             return state.tr.join(state.selection.to, 2)
  //           }
  //         }
  //       },
  //     }),
  //   ]
  // },
})

export default Page
