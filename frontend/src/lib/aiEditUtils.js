import { toast } from "@/hooks/use-toast"
import { generateAIEditId } from "@/tiptap/extensions/AIEdit/AIEdit"
import { createNodeFromContent } from "@tiptap/core"
import { DOMSerializer } from "prosemirror-model"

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
 * Applies an AI edit operation (insert, delete, or replace) to the document
 * based on a target node ID.
 */
export function applyEditOperation(editor, operation) {
  const { state, view, schema } = editor
  const { node_id, delete_operation, insert_operation } = operation

  // --- 1. Validate Node ID ---
  if (!node_id) {
    console.error("Missing node_id for AI edit:", operation)
    toast({ title: "Edit Error", description: "No target node ID provided.", variant: "destructive" })
    return
  }

  // --- 2. Find Node by ID ---
  const targetNodeInfo = findNodePosById(state.doc, node_id)

  if (!targetNodeInfo) {
    console.error(`Node with ID "${node_id}" not found in the document.`)
    toast({
      title: "Edit Error",
      description: `Target node (ID: ${node_id}) not found. It might have been deleted.`,
      variant: "destructive",
    })
    return
  }

  const { pos, node } = targetNodeInfo
  const range = { from: pos, to: pos + node.nodeSize } // Calculate range from found node

  const tr = state.tr
  const editId = generateAIEditId()
  const childrenNodes = []

  // --- 3. Conditionally Prepare Deletion Node ---
  let deletionNode = null
  const deleteHtml = delete_operation?.content || ""
  if (deleteHtml.trim() !== "") {
    try {
      const deletionContent = createNodeFromContent(deleteHtml, schema, {
        parseOptions: { preserveWhitespace: "full" },
      })
      if (deletionContent && (!deletionContent.isText || deletionContent.textContent.trim())) {
        deletionNode = schema.nodes.aiDeletion.create({}, deletionContent)
        childrenNodes.push(deletionNode)
      } else {
        console.warn("Parsed deletion HTML resulted in empty content, skipping deletion node.")
      }
    } catch (error) {
      console.error("Error parsing AI deletion content:", error, "HTML:", deleteHtml)
      toast({
        title: "Error Parsing Deletion",
        description: "Could not process deletion content.",
        variant: "destructive",
      })
    }
  }

  // --- 4. Conditionally Prepare Insertion Node ---
  let insertionNode = null
  const insertHtml = insert_operation?.content || ""
  if (insertHtml.trim() !== "") {
    try {
      const insertionContent = createNodeFromContent(insertHtml, schema, {
        parseOptions: { preserveWhitespace: "full" },
      })
      if (insertionContent && (!insertionContent.isText || insertionContent.textContent.trim())) {
        insertionNode = schema.nodes.aiInsertion.create({}, insertionContent)
        childrenNodes.push(insertionNode)
      } else {
        console.warn("Parsed insertion HTML resulted in empty content, skipping insertion node.")
      }
    } catch (error) {
      console.error("Error parsing AI insertion content:", error, "HTML:", insertHtml)
      toast({
        title: "Error Parsing Insertion",
        description: "Could not process insertion content.",
        variant: "destructive",
      })
    }
  }

  // --- 5. Check if any operation produced content ---
  if (childrenNodes.length === 0) {
    console.warn("AI Edit resulted in no content for deletion or insertion. Aborting edit application.")
    toast({ title: "Empty Edit", description: "The AI edit didn't contain any changes.", variant: "warning" })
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
  const newDocumentJSON = JSON.parse(JSON.stringify(documentJSON))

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
