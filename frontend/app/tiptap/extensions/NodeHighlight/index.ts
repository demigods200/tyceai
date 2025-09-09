import { useEditorStore } from "@/hooks/use-editor-store"
import { Extension } from "@tiptap/core"
import { Node as PMNode } from "@tiptap/pm/model"
import { Plugin, PluginKey } from "@tiptap/pm/state"
import { Decoration, DecorationSet } from "@tiptap/pm/view"

export const nodeHighlightPluginKey = new PluginKey("nodeHighlight")

// Target nodes that can be highlighted (matching UniqueID extension)
const HIGHLIGHTABLE_NODES = new Set(["paragraph", "heading", "table", "blockquote", "bulletList", "orderedList"])

function findNodesByIds(doc: PMNode, targetIds: string[]): Array<{ pos: number; node: PMNode; nodeSize: number }> {
  const matches: Array<{ pos: number; node: PMNode; nodeSize: number }> = []

  if (!targetIds.length) return matches

  doc.descendants((node, pos) => {
    // Check if this node type can be highlighted and has an ID
    if (HIGHLIGHTABLE_NODES.has(node.type.name) && node.attrs.id) {
      // If this node's ID is in our target list, add it to matches
      if (targetIds.includes(node.attrs.id)) {
        matches.push({ pos, node, nodeSize: node.nodeSize })
      }
    }
  })

  return matches
}

function createNodeDecorations(doc: PMNode, targetIds: string[], className: string): DecorationSet {
  const matches = findNodesByIds(doc, targetIds)

  if (!matches.length) {
    return DecorationSet.empty
  }

  const decorations = matches.map(({ pos, nodeSize }) => {
    // Create a node decoration that highlights the entire node
    return Decoration.node(pos, pos + nodeSize, {
      class: className,
    })
  })
  console.log("length of decorations", decorations.length)

  return DecorationSet.create(doc, decorations)
}

const nodeHighlightPlugin = new Plugin({
  key: nodeHighlightPluginKey,
  state: {
    init: () => DecorationSet.empty,
    apply(tr, oldState) {
      // 1. Get nodeHighlights from store
      const nodeHighlights = useEditorStore.getState().nodeHighlights || []
      console.log("nodeHighlights", nodeHighlights)

      if (!nodeHighlights.length) {
        return DecorationSet.empty
      }

      // 2. Find nodes with matching IDs using UniqueID extension
      // 3. Create node decorations for matched nodes
      return createNodeDecorations(tr.doc, nodeHighlights, "node-highlight")
    },
  },
  props: {
    decorations(state) {
      return this.getState(state)
    },
  },
})

const NodeHighlight = Extension.create({
  name: "nodeHighlight",

  addProseMirrorPlugins() {
    return [nodeHighlightPlugin]
  },
})

export default NodeHighlight
