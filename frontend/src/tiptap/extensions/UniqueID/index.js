import { Extension } from "@tiptap/core"
import { Plugin, PluginKey } from "@tiptap/pm/state"
import { nanoid } from "nanoid"

export const UniqueIDKey = new PluginKey("uniqueID")

const ID_TARGET_NODES = new Set([
  "paragraph",
  "heading",
  "table",
  "blockquote",
  "bulletList",
  "orderedList",
  "tableRow",
  "listItem",
])

const NODE_ID_LENGTH = 8

export function applyUniqueIds(tr) {
  let modified = false
  // Store newly generated IDs in this transaction to check for immediate duplicates
  const generatedIdsThisTransaction = new Set()

  // Iterate through the changes in the new document state
  tr.doc.descendants((node, pos) => {
    // Check if it's a target node type and doesn't already have an ID
    if (ID_TARGET_NODES.has(node.type.name) && !node.attrs.id) {
      // Double-check the node still exists at this position in the current transaction
      // This avoids errors if the node was created and deleted within the same chain of transactions
      const nodeInTr = tr.doc.nodeAt(pos)
      if (nodeInTr && nodeInTr.eq(node) && !nodeInTr.attrs.id) {
        let newId = nanoid(NODE_ID_LENGTH)

        // Simple collision check within this transaction (extremely unlikely but safe)
        while (generatedIdsThisTransaction.has(newId)) {
          console.warn(`NanoID collision within transaction for ${node.type.name}, regenerating...`)
          newId = nanoid(NODE_ID_LENGTH)
        }

        // TODO: figure out what's really wrong with setNodeAttribute call here
        try {
          tr.setNodeAttribute(pos, "id", newId)
          generatedIdsThisTransaction.add(newId)
          modified = true
        } catch (e) {
          console.warn(e)
        }
      }
    }
    // Continue descent for other nodes (e.g., document, lists containing listItems)
    return true
  })

  // Return the modified transaction if any IDs were added, otherwise null
  return modified ? tr : null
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

  // Use a ProseMirror plugin to assign IDs to newly created nodes
  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: UniqueIDKey,
        // 'appendTransaction' is called after each transaction, allowing us to modify it
        appendTransaction: (transactions, oldState, newState) => {
          const tr = newState.tr

          // Only process transactions that changed the document
          if (!transactions.some((transaction) => transaction.docChanged)) {
            return null
          }

          return applyUniqueIds(tr)
        },
      }),
    ]
  },
})
