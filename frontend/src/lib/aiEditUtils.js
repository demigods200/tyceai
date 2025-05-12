import { generateAIEditId } from "@/tiptap/extensions/AIEdit/AIEdit"
import { createNodeFromContent, Editor } from "@tiptap/core"
import DOMPurify from "dompurify"
import diff from "html-diff-ts"
import { DOMSerializer } from "prosemirror-model"
import { toast } from "sonner"

/**
 * Format HTML and add nodeId as html comments on top of nodes
 * @param {Element} element
 * @param {number} [level=0]
 * @returns {string}
 */
function formatHTML(element, level = 0) {
  let space = " ".repeat(level * 4)
  let html = ""

  if (element.nodeType === element.TEXT_NODE) {
    return space + element.textContent + "\n"
  }

  const tag = element.tagName
  const closingTag = `</${tag}>`.toLowerCase()

  if (element.id) {
    html += space + "<!-- NodeId: " + element.id + " -->\n"
  }

  html += space + element.outerHTML.replace(element.innerHTML + closingTag, "") + "\n"
  for (const elem of Array.from(element.childNodes)) {
    html += formatHTML(elem, level + 1)
  }
  html += space + closingTag + "\n"
  return html
}

/**
 * Creates a flattened representation of the document structure in single level of a Page node
 * showing node types, IDs, positions, and content
 *
 * @param {Editor} editor - The Tiptap editor instance
 * @returns {string} - Formatted string representation of document structure
 */
export const getFormattedHTML = (editor) => {
  if (!editor) return ""

  const serializer = DOMSerializer.fromSchema(editor.schema)

  let map = `<html-document-description>
HTML Document Structure below in the following format:

<!-- NodeId: nodeId -->
<tag id=nodeId />

where nodeId is the unique identifier for the NodeBlock, NodeBlockType is one of Tiptap/ProseMirror NodeBlock types.
</html-document-description>
<html-document-content>
`

  // Get the page node which is the first child of doc
  const pageNode = editor.state.doc.firstChild

  /** @type{HTMLElement} */
  const pageDom = serializer.serializeNode(pageNode)
  const html = formatHTML(pageDom)
  // console.log(html)

  map += html

  map += `</html-document-content>`
  return map
}

/**
 * Finds the position and node object for a given id attribute.
 * @param {import('@tiptap/pm/model').Node} doc The ProseMirror document node.
 * @param {string} nodeId The id to search for.
 * @returns {{pos: number, node: import('@tiptap/pm/model').Node} | null} The position and node, or null if not found.
 */
export function findNodePosById(doc, nodeId) {
  let found = null
  if (!nodeId) return null

  doc.descendants((node, pos) => {
    if (node.attrs.id === nodeId) {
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
export function applyEditOperation(editor, operation, tr = undefined) {
  const { state, view, schema } = editor
  const { node_id, operation_type, content } = operation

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
    return tr
  }

  let range
  const { pos, node } = targetNodeInfo
  if (operation_type === "delete" || operation_type === "replace") {
    range = { from: pos, to: pos + node.nodeSize }
  } else if (operation_type === "insert") {
    range = { from: pos + node.nodeSize, to: pos + node.nodeSize } // Insert after the target node
  }

  const transaction = tr || state.tr
  const editId = generateAIEditId()

  let changes = ""
  const oldContent = document.getElementById(node_id).outerHTML
  if (operation_type === "replace" || operation_type === "delete") {
    changes = DOMPurify.sanitize(diff(oldContent, content))
  } else {
    changes = DOMPurify.sanitize(diff("", content))
  }

  const aiEditNode = schema.nodes.AIEdit.create({
    "data-ai-edit-id": editId,
    changes,
  })

  // --- 7. Replace Content in Range (using the range derived from node_id) ---
  transaction.setMeta("preventSave", true)
  transaction.replaceWith(range.from, range.to, aiEditNode)
  if (!tr) {
    view.dispatch(transaction)
  }
  console.log(`Applied AI Edit (ID: ${editId}) for Node ID: ${node_id} at range [${range.from}, ${range.to}]`)
  return transaction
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
      const changesNode = document.createElement("div")
      changesNode.innerHTML = node.attrs.changes

      changesNode.querySelectorAll("del").forEach((del) => {
        del.outerHTML = del.innerHTML
      })
      changesNode.querySelectorAll("ins").forEach((ins) => {
        ins.outerHTML = ""
      })

      let content
      if (changesNode.innerHTML) {
        content = createNodeFromContent(changesNode.innerHTML, view.state.schema)
      } else {
        content = Fragment.empty
      }
      if (content) {
        // If aiDeletion exists and has content, add its content to the resolved list
        resolvedPageContent.push(...content)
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
 * Retrieves a list of all id attributes from the direct children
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
    const nodeId = node.attrs.id
    if (nodeId) {
      nodeIds.push(nodeId)
    }
  })

  return nodeIds
}
