import { S3Folder } from "@/services/s3Service"
import { DOMSerializer } from "prosemirror-model"
import { generateSlug } from "random-word-slugs"

export function createNewDocument() {
  const slug = generateSlug(2, {
    format: "Title",
    partsOfSpeech: ["adjective", "noun"],
    categories: {
      adjective: ["appearance", "color", "condition", "personality", "size"],
      noun: ["animals", "business", "food", "place", "technology", "thing"],
    },
  })

  const newDocumentName = `Untitled ${slug}.tyce`
  const newDocumentUrl = `${S3Folder.DOCUMENTS}/${newDocumentName}`

  const params = new URLSearchParams(window.location.search)
  params.set("documentUrl", newDocumentUrl)
  // Use window.location instead of router.replace() to ensure a clean navigation
  window.location.href = `/chat-editor?${params.toString()}`
  return false
}

/**
 * Gets the JSON pointer path for a node in the document
 * @param {Object} doc - The ProseMirror document
 * @param {Object} targetNode - The target node to find the path for
 * @param {number} targetPos - The position of the target node
 * @returns {string} - JSON pointer path (e.g., "/content/0/content/1")
 */
export function getNodePath(doc, targetNode, targetPos) {
  let path = null
  const stack = []

  // Traverse all nodes in the document from start (0) to end (doc.content.size)
  doc.nodesBetween(0, doc.content.size, (node, pos, parent, index) => {
    // Check if current node's position range contains our target position
    // node.nodeSize includes the node itself plus all its content
    if (pos <= targetPos && pos + node.nodeSize > targetPos) {
      if (parent && node.isBlock && node.type.name !== "page") {
        stack.push(index)
      }
      if (pos === targetPos && node === targetNode) {
        path = stack.reduce((acc, idx) => acc + `/content/${idx}`, "")
        return false // stop traversal
      }
      return true
    }
    // If we've moved past the target position range,
    // pop the last index from the stack since we're moving back up the tree to the parent node
    if (pos + node.nodeSize <= targetPos && stack.length > 0) {
      stack.pop()
    }
    // stop traversal as we won't encounter the target node anymore
    if (pos > targetPos) return false
    return true
  })

  // pre-pend the root "doc" node to the path
  return "/content/0" + path
}

/**
 * Creates a flattened representation of the document structure in single level of a Page node
 * showing node types, IDs, positions, and content
 *
 * @param {Editor} editor - The Tiptap editor instance
 * @returns {string} - Formatted string representation of document structure
 */
export const getFlatContentOnPageLevel = (editor) => {
  if (!editor) return ""

  const serializer = DOMSerializer.fromSchema(editor.schema)

  let map = `<flattened-document-description>
Flattened Document Structure below in the following format:
[node_id] NodeBlockType (range: a-b)
where node_id is the unique identifier for the NodeBlock, NodeBlockType is one of Tiptap/ProseMirror NodeBlock types, and a and b in range is starting and end positions of the Range of ProseMirror's NodeBlock.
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
    const to = from + node.nodeSize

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

    const nodeId = node.attrs["data-node-id"] || "NO_ID" // Get the node ID, provide fallback

    map += `[${nodeId}] ${node.type.name} (range: ${from}-${to}):\n${content}\n\n`
  })

  map += `</flattened-document-content>`
  return map
}
