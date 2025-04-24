import { generateAIEditId } from "@/tiptap/extensions/AIEdit/AIEdit"
import { createNodeFromContent, Editor } from "@tiptap/core"
import { DOMSerializer } from "prosemirror-model"
import { toast } from "sonner"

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

/**
 * Finds the position and node object for a given data-node-id attribute.
 * @param {import('@tiptap/pm/model').Node} doc The ProseMirror document node.
 * @param {string} nodeId The data-node-id to search for.
 * @returns {{pos: number, node: import('@tiptap/pm/model').Node} | null} The position and node, or null if not found.
 */
export function findNodePosById(doc, nodeId) {
  let found = null
  if (!nodeId) return null

  doc.descendants((node, pos) => {
    if (node.attrs["data-node-id"] === nodeId) {
      found = { pos, node }
      return false // Stop searching once found
    }
    return true // Continue searching otherwise
  })
  return found
}

/**
 * Removes a specified attribute from all elements in an HTML string.
 * @param {string} htmlString The input HTML.
 * @param {string} attributeName The name of the attribute to remove.
 * @returns {string} The HTML string with the specified attribute removed.
 */
function removeAttributeFromHtml(htmlString, attributeName) {
  if (!htmlString || !htmlString.trim() || !attributeName) return htmlString || "" // Return original/empty if input is invalid

  try {
    const parser = new DOMParser()
    const doc = parser.parseFromString(htmlString, "text/html")

    // Find all elements with the specified attribute and remove it
    doc.querySelectorAll(`[${attributeName}]`).forEach((el) => {
      el.removeAttribute(attributeName)
    })

    return doc.body.innerHTML
  } catch (error) {
    console.error(`Error removing attribute "${attributeName}" from HTML:`, error)
    return htmlString // Return original HTML as fallback on error
  }
}

/**
 * Applies an AI edit operation (insert, delete, or replace) to the document
 * based on a target node ID.
 * @param {Editor} editor
 */
export function applyEditOperation(editor, operation) {
  const { state, view, schema } = editor
  const { node_id, operation_type, delete_operation_content, insert_operation_content } = operation

  // --- 1. Validate Node ID ---
  if (!node_id) {
    console.error("Missing node_id for AI edit:", operation)
    toast.error("Edit Error", { description: "No target node ID provided.", variant: "destructive" })
    return
  }

  // --- 2. Find Node by ID ---
  const targetNodeInfo = findNodePosById(state.doc, node_id)

  if (!targetNodeInfo) {
    console.error(`Node with ID "${node_id}" not found in the document.`)
    toast.error("Edit Error", {
      description: `Target node (ID: ${node_id}) not found. It might have been deleted.`,
    })
    return
  }

  let range
  const { pos, node } = targetNodeInfo
  if (operation_type === "delete" || operation_type === "replace") {
    range = { from: pos, to: pos + node.nodeSize }
  } else if (operation_type === "insert") {
    range = { from: pos + node.nodeSize, to: pos + node.nodeSize } // Insert after the target node
  }

  const tr = state.tr
  const editId = generateAIEditId()
  const childrenNodes = []

  // --- 3. Conditionally Prepare Deletion Node ---
  let deletionNode = null
  if (operation_type === "delete" || operation_type === "replace") {
    const deleteHtml = delete_operation_content || ""
    if (deleteHtml.trim() !== "") {
      try {
        // instead of using ai generated html for deleted node, use node from the node id
        deletionNode = schema.nodes.aiDeletion.create({}, node)
        childrenNodes.push(deletionNode)
      } catch (error) {
        console.error("Error parsing AI deletion content:", error, "HTML:", deleteHtml)
        toast.error("Error Parsing Deletion", {
          description: "Could not process deletion content.",
        })
      }
    }
  }

  // --- 4. Conditionally Prepare Insertion Node ---
  let insertionNode = null
  if (operation_type === "insert" || operation_type === "replace") {
    const insertHtml = insert_operation_content || ""
    if (insertHtml.trim() !== "") {
      try {
        // Remove data-node-id from HTML string so that new node-id is created by UniqueID plugin and
        // Apply button is disabled if edit is Accepted
        const insertHtmlWithoutNodeId = removeAttributeFromHtml(insertHtml, "data-node-id")

        const insertionContent = createNodeFromContent(insertHtmlWithoutNodeId, schema, {
          parseOptions: { preserveWhitespace: "full" },
        })
        const hasContent = insertionContent && (!insertionContent.isText || insertionContent.textContent.trim())
        if (hasContent) {
          insertionNode = schema.nodes.aiInsertion.create({}, insertionContent)
          childrenNodes.push(insertionNode)
        } else {
          console.warn("Parsing the HTML resulted in empty content, skipping insertion node.")
        }
      } catch (error) {
        console.error("Error parsing AI insertion content:", error, "HTML:", insertHtmlWithoutNodeId)
        toast.error("Error Parsing Insertion", {
          description: "Could not process insertion content.",
        })
      }
    }
  }

  // --- 5. Check if any operation produced content ---
  if (childrenNodes.length === 0) {
    console.warn("AI Edit resulted in no content for deletion or insertion. Aborting edit application.")
    toast.warning("Empty Edit", { description: "The AI edit didn't contain any changes." })
    return
  }

  // --- 6. Create the Main AIEdit Node ---
  const aiEditNode = schema.nodes.AIEdit.create({ "data-ai-edit-id": editId }, childrenNodes)

  // --- 7. Replace Content in Range (using the range derived from node_id) ---
  tr.setMeta("preventUpdate", true)
  tr.replaceWith(range.from, range.to, aiEditNode)
  view.dispatch(tr)
  console.log(
    `Applied AI Edit (ID: ${editId}) for Node ID: ${node_id} with children: ${childrenNodes.map((n) => n.type.name).join(", ")} at range [${range.from}, ${range.to}]`,
  )
}

/**
 * Processes a Tiptap document JSON object and returns a new object
 * where all AIEdit nodes have been resolved by "rejecting" the edit.
 * - If AIEdit contains aiDeletion, AIEdit is replaced by aiDeletion's content.
 * - If AIEdit does not contain aiDeletion, AIEdit is removed.
 * @param {object} documentJSON The Tiptap document root object (from editor.getJSON()).
 * @returns {object | null} A new document object with edits rejected, or null if input is invalid.
 */
export function rejectAIEditsInJSON(documentJSON) {
  if (!documentJSON || typeof documentJSON !== "object" || !Array.isArray(documentJSON.content)) {
    console.error("Invalid documentJSON structure provided to resolveAIEditsInJSON")
    return null
  }

  // Deep clone the entire document object to avoid modifying the original editor state
  const newDocumentJSON = structuredClone(documentJSON)

  // Find the 'page' node (assuming it's the first main content node)
  const pageNode = newDocumentJSON.content.find((node) => node.type === "page")

  if (!pageNode || !Array.isArray(pageNode.content)) {
    console.warn("Could not find 'page' node or its content in documentJSON")
    return newDocumentJSON
  }

  // Process the content of the page node to handle AIEdits
  const resolvedPageContent = []
  for (const node of pageNode.content) {
    if (node.type === "AIEdit") {
      // Found an AIEdit node, check for aiDeletion inside it
      const deletionNode = node.content?.find((child) => child.type === "aiDeletion")

      if (deletionNode && Array.isArray(deletionNode.content)) {
        // If aiDeletion exists and has content, add its content to the resolved list
        resolvedPageContent.push(...deletionNode.content)
      } else {
        // If aiDeletion doesn't exist or has no content,
        // simply skip adding anything, effectively removing the AIEdit node.
      }
    } else {
      // If it's not an AIEdit node, keep it as is
      resolvedPageContent.push(node)
    }
  }

  // Replace the original page content with the resolved content
  pageNode.content = resolvedPageContent
  return newDocumentJSON
}

/**
 * Retrieves a list of all data-node-id attributes from the direct children
 * of the 'page' node in the Tiptap editor.
 *
 * @param {Editor} editor - The Tiptap editor instance.
 * @returns {string[]} An array of node IDs found on the page level.
 */
export const getNodeIdsOnPageLevel = (editor) => {
  if (!editor?.state?.doc) return []

  const pageNode = editor.state.doc.firstChild
  if (!pageNode || pageNode.type.name !== "page") {
    console.warn("Could not find 'page' node as the first child of the document.")
    return []
  }

  const nodeIds = []
  pageNode.forEach((node) => {
    const nodeId = node.attrs["data-node-id"]
    if (nodeId) {
      nodeIds.push(nodeId)
    }
  })

  return nodeIds
}
