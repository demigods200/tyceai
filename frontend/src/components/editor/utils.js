import { S3Folder } from "@/services/s3Service"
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

  const newDocumentName = `Untitled ${slug}.json`
  const newDocumentUrl = `${S3Folder.DOCUMENTS}/${newDocumentName}`

  const params = new URLSearchParams(window.location.search)
  params.set("documentUrl", newDocumentUrl)
  // Use window.location instead of router.replace() to ensure a clean navigation
  window.location.href = `/editor?${params.toString()}`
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
