import { Extension } from "@tiptap/core"
import type { Node } from "@tiptap/pm/model"
import { Plugin, PluginKey, TextSelection, Transaction } from "@tiptap/pm/state"
import { nanoid } from "nanoid"

import { getRangeByNodeId } from "./utils"

export const UniqueIDKey = new PluginKey("uniqueID")

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    uniqueID: {
      /**
       * Select node by nodeId
       * @example editor.commands.selectByNodeId()
       */
      selectByNodeId: (nodeId: string) => ReturnType
    }
  }
}
const ID_TARGET_NODES = new Set([
  "paragraph",
  "heading",
  "table",
  "blockquote",
  "bulletList",
  "orderedList",
  // "tableRow",
  // "listItem",
])

const NODE_ID_LENGTH = 8

export function applyUniqueIds(tr: Transaction, node: Node, generatedIds = new Set(), parentPos = 0, depth = 0) {
  node.descendants((node, pos) => {
    // Check if it's a target node type
    if (ID_TARGET_NODES.has(node.type.name)) {
      // check if node id is duplicate or not
      if (!node.attrs.id || generatedIds.has(node.attrs.id)) {
        let newId = nanoid(NODE_ID_LENGTH)

        // Simple collision check within this transaction (extremely unlikely but safe)
        while (generatedIds.has(newId)) {
          console.warn(`NanoID collision within transaction for ${node.type.name}, regenerating...`)
          newId = nanoid(NODE_ID_LENGTH)
        }

        const absPos = parentPos + pos + depth
        tr.setNodeAttribute(absPos, "id", newId)
        generatedIds.add(newId)
      } else {
        generatedIds.add(node.attrs.id)
      }
    }
    applyUniqueIds(tr, node, generatedIds, pos + parentPos, depth + 1)
    return false
  })

  return tr
}

export const UniqueID = Extension.create({
  name: "uniqueID",

  // Define the 'id' attribute globally for target nodes
  addGlobalAttributes() {
    return [
      {
        types: Array.from(ID_TARGET_NODES),
        attributes: {
          id: {
            default: null, // Start with null, ID assigned by plugin
            parseHTML: (element) => element.id,
            renderHTML: (attributes) => {
              // Only render the attribute if it has a value
              return attributes.id ? { id: attributes.id } : {}
            },
            // Don't copy ID on split; the new node will get its own ID via the plugin
            keepOnSplit: false,
          },
        },
      },
    ]
  },

  addCommands() {
    return {
      selectByNodeId:
        (nodeId: string) =>
        ({ state, dispatch }) => {
          const range = getRangeByNodeId(state, nodeId)
          if (!range) return false
          if (!dispatch) return true
          const { from, to } = range

          dispatch(state.tr.setSelection(TextSelection.create(state.doc, from, to)).scrollIntoView())
          return true
        },
    }
  },

  // Use a ProseMirror plugin to assign IDs to newly created nodes
  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: UniqueIDKey,
        // 'appendTransaction' is called after each transaction, allowing us to modify it
        appendTransaction: (transactions, _oldState, newState) => {
          const tr = newState.tr

          // Only process transactions that changed the document
          if (!transactions.some((transaction) => transaction.docChanged)) {
            return null
          }

          return applyUniqueIds(tr, tr.doc)
        },
      }),
    ]
  },
})
