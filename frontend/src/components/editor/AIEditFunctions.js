import { toast } from "@/hooks/use-toast"
import { generateAIEditId } from "@/tiptap/extensions/AIEdit"
import { createNodeFromContent } from "@tiptap/core"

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
  tr.replaceWith(range.from, range.to, aiEditNode)
  view.dispatch(tr)
  console.log(
    `Applied AI Edit (ID: ${editId}) for Node ID: ${node_id} with children: ${childrenNodes.map((n) => n.type.name).join(", ")} at range [${range.from}, ${range.to}]`,
  )
}
