import { generateAIEditId } from "@/tiptap/extensions/AIEdit"
import type { ChatEdit } from "@/types/chat"
import { createNodeFromContent, Editor, elementFromString } from "@tiptap/core"
import { Transaction } from "@tiptap/pm/state"
import DOMPurify from "dompurify"
import diff from "html-diff-ts"
import { nanoid } from "nanoid"
import { DOMParser, DOMSerializer, Fragment, Node, Schema } from "prosemirror-model"
import { toast } from "sonner"

function formatHTML(element: Element, level = 0) {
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
    html += formatHTML(elem as Element, level + 1)
  }
  html += space + closingTag + "\n"
  return html
}

export const getFormattedHTML = (editor?: Editor) => {
  let map = `<html-document-description>
HTML Document Structure below in the following format:

<!-- NodeId: nodeId -->
<tag id=nodeId />

where nodeId is the unique identifier for the NodeBlock, NodeBlockType is one of Tiptap/ProseMirror NodeBlock types.
</html-document-description>
<html-document-content>
`
  // Return dummy context with empty paragraph
  if (!editor) {
    const nodeId = nanoid(8)
    map += `<div pageheight="29.7" pagewidth="21" data-margin-top="96" data-margin-bottom="96" data-margin-left="96" data-margin-right="96">
    <!-- NodeId: ${nodeId} -->
    <p style="font-size: 12pt; line-height: 1.38; margin-top: 10pt; margin-bottom: 10pt; text-align: left" id="${nodeId}"></p>
  </div>
    `
    map += "</html-document-content>"
    return map
  }

  const serializer = DOMSerializer.fromSchema(editor.schema)

  // Get the page node which is the first child of doc
  const pageNode = editor.state.doc.firstChild

  const pageDom = serializer.serializeNode(pageNode!)
  const html = formatHTML(pageDom as HTMLElement)

  map += html

  map += `</html-document-content>`
  return map
}

export function findNodePosById(doc: Node, nodeId: string) {
  let found: { pos: number; node: Node } | undefined
  if (!nodeId) return undefined

  doc.descendants((node, pos) => {
    if (node.attrs.id === nodeId) {
      found = { pos, node }
      return false // Stop searching once found
    }
    return true // Continue searching otherwise
  })
  return found
}

export function removeAttributeFromHtml(htmlString: string, attributeName: string) {
  if (!htmlString || !htmlString.trim() || !attributeName) return htmlString || "" // Return original/empty if input is invalid

  try {
    const doc = elementFromString(htmlString)

    // Find all elements with the specified attribute and remove it
    doc.querySelectorAll(`[${attributeName}]`).forEach((el) => {
      el.removeAttribute(attributeName)
    })

    return doc.innerHTML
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
export function applyEditOperation(editor: Editor, operation: ChatEdit, tr: Transaction) {
  const { state, view, schema } = editor
  let { node_id, operation_type, content } = operation

  // --- 1. Validate Node ID ---
  if (!node_id) {
    console.error("Missing node_id for AI edit:", operation)
    toast.error("Edit Error", { description: "No target node ID provided." })
    throw Error("Missing node_id for AI edit: " + operation)
  }

  // --- 2. Find Node by ID ---
  let targetNodeInfo = findNodePosById(tr.doc, node_id)

  if (!tr.doc.textContent) {
    // if document is empty apply edit to first paragraph
    const firstParagraph = tr.doc.nodeAt(1)!
    targetNodeInfo = { node: firstParagraph, pos: 1 }
    node_id = firstParagraph.attrs.id
    operation_type = "replace"
  }

  if (!targetNodeInfo) {
    console.error(`Node with ID "${node_id}" not found in the document.`)
    toast.error("Edit Error", {
      description: `Target node (ID: ${node_id}) not found. It might have been deleted.`,
    })
    return tr
  }

  let range: { from: number; to: number }
  const { pos, node } = targetNodeInfo
  if (operation_type === "delete" || operation_type === "replace") {
    range = { from: pos, to: pos + node.nodeSize }
  } else {
    range = { from: pos + node.nodeSize, to: pos + node.nodeSize } // Insert after the target node
  }

  const transaction = tr || state.tr
  const editId = generateAIEditId()

  // this will normalize the content according to the schema and fix missing nodes
  const serializer = DOMSerializer.fromSchema(editor.schema)
  const parser = DOMParser.fromSchema(editor.schema)
  const parsedDoc = parser.parse(elementFromString(content))
  const parsedNode = parsedDoc.children.at(0)!

  content = (serializer.serializeNode(parsedNode) as HTMLElement).innerHTML

  let changes = ""
  let oldNode = document.getElementById(node_id)
  if (!oldNode) {
    // ProseMirror doesn't allow attaching attrs to table dom element
    // So we have to create the old html from the schema
    const serializer = DOMSerializer.fromSchema(editor.schema)
    const tableNode = editor.$doc.querySelector("table", { id: node_id })
    if (tableNode) {
      oldNode = serializer.serializeNode(tableNode.node) as HTMLElement
    }
  }
  if (operation_type === "replace" || operation_type === "delete") {
    changes = DOMPurify.sanitize(
      diff(oldNode?.outerHTML ?? "", content, {
        blocksExpression: [
          {
            exp: /<span style=".*">.*<\/span>/g,
          },
        ],
      }),
    )
  } else {
    changes = DOMPurify.sanitize(diff("", content))
  }

  const aiEditNode = schema.nodes.AIEdit.create({
    "data-ai-edit-id": editId,
    operation_type,
    addition: content,
    deletion: oldNode?.outerHTML ?? "",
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

function removeNodeType(doc: any, schema: Schema, nodeTypeToRemove: string): any | null {
  // If it's a node and its type matches the one to remove, return null
  if (doc.type === nodeTypeToRemove) {
    if (!doc.attrs?.deletion) {
      return null
    }

    const node = createNodeFromContent(doc.attrs.deletion, schema).toJSON()
    return node
  }

  // Recursively process the content array if it exists
  if (Array.isArray(doc.content)) {
    const newContent = doc.content
      .flatMap((child: any) => removeNodeType(child, schema, nodeTypeToRemove))
      .filter(Boolean) // remove nulls

    return {
      ...doc,
      content: newContent,
    }
  }

  return doc
}

/**
 * Processes a Tiptap document JSON object and returns a new object
 * where all AIEdit nodes have been resolved by "rejecting" the edit.
 * - If AIEdit contains aiDeletion, AIEdit is replaced by aiDeletion's content.
 * - If AIEdit does not contain aiDeletion, AIEdit is removed.
 */
export function rejectAIEditsInJSON(editor: Editor) {
  const json = editor.getJSON()
  return removeNodeType(json, editor.view.state.schema, "AIEdit")
}

/**
 * Retrieves a list of all id attributes from the direct children
 * of the 'page' node in the Tiptap editor.
 */
export const getNodeIdsOnPageLevel = (editor: Editor) => {
  if (!editor?.state?.doc) return []

  const pageNode = editor.state.doc.firstChild
  if (!pageNode || pageNode.type.name !== "page") {
    console.warn("Could not find 'page' node as the first child of the document.")
    return []
  }

  const nodeIds: string[] = []
  pageNode.forEach((node) => {
    const nodeId = node.attrs.id
    if (nodeId) {
      nodeIds.push(nodeId)
    }
  })

  return nodeIds
}

/**
 * Dispatches a ProseMirror transaction to accept a specific edit.
 * It replaces the 'AIEdit' wrapper node with its inner content.
 */
export function acceptAIEdit(editor: Editor, pos: number, tr: Transaction) {
  const { state } = editor.view
  const node = state.doc.nodeAt(pos)

  if (!node || node.type.name !== "AIEdit") {
    console.warn(`AIEditPlugin: Node at pos ${pos} is not the expected edit. Cannot accept.`, node)
    return tr // Stop if validation fails
  }

  const changesNode = document.createElement("div")
  changesNode.innerHTML = node.attrs.addition

  let content: Fragment | Node
  if (changesNode.innerHTML) {
    content = createNodeFromContent(changesNode.innerHTML, editor.view.state.schema)
  } else {
    content = Fragment.empty
  }

  let transaction = state.tr
  if (tr) {
    transaction = tr
  }
  // Replace the entire AIEdit node with the insertion content (or empty)
  transaction = transaction.replaceWith(pos, pos + node.nodeSize, content)
  if (editor.$pos(pos).node.type.name === "listItem") {
    // prosemirror adds empty paragraph with break line before AIEdit node
    // it renders a line break when you export it to docx
    // so after edits join the edited list item paragraph with that empty paragraph
    const emptyParagraph = editor.$pos(pos).node.children.at(0)
    if (emptyParagraph?.content.size === 0) {
      transaction = transaction.join(pos)
    }
  }
  if (!tr) {
    editor.view.dispatch(transaction)
  }
  return transaction
}

/**
 * Dispatches a ProseMirror transaction to reject a specific edit.
 * It deletes the entire 'AIEdit' wrapper node and its content.
 */
export function rejectAIEdit(editor: Editor, pos: number, tr: Transaction) {
  const { state } = editor.view
  const node = state.doc.nodeAt(pos)

  if (!node || node.type.name !== "AIEdit") {
    console.warn(`AIEditPlugin: Node at pos ${pos} is not the expected edit. Cannot reject.`, node)
    return tr // Stop if validation fails
  }

  const changesNode = document.createElement("div")
  changesNode.innerHTML = node.attrs.deletion

  if (changesNode.innerHTML && editor.$pos(pos).node.type.name === "tableCell") {
    // Breakline get added within paragraph if it's inside tableCell
    // TODO: this is happening inside applyEditOperation where we store content of old node in node.attrs.deletion
    // Try to fix it from there later. Need more testing with that one
    const children = Array.from(changesNode.firstElementChild?.children ?? [])
    for (const child of children) {
      if (child?.tagName === "BR" && child.classList.contains("ProseMirror-trailingBreak")) {
        child.remove()
      }
    }
  }

  let content: Fragment | Node = Fragment.empty
  if (node.attrs.operation_type === "replace" && changesNode.innerHTML) {
    content = createNodeFromContent(changesNode.innerHTML, editor.view.state.schema)
  }

  let transaction = state.tr
  if (tr) {
    transaction = tr
  }
  // Replace the entire AIEdit node with the deletion content (or empty)
  transaction = transaction.replaceWith(pos, pos + node.nodeSize, content)
  transaction.setMeta("preventSave", true)
  if (editor.$pos(pos).node.type.name === "listItem") {
    // prosemirror adds empty paragraph with break line before AIEdit node
    // it renders a line break when you export it to docx
    // so after edits join the edited list item paragraph with that empty paragraph
    const emptyParagraph = editor.$pos(pos).node.children.at(0)
    if (emptyParagraph?.content.size === 0) {
      transaction = transaction.join(pos)
    }
  }
  // If tr is passed do not dispatch it. Used for bulk operations
  if (!tr) {
    editor.view.dispatch(transaction)
  }
  return transaction
}

/**
 * Dispatches a ProseMirror transaction to reject all the edits.
 * It deletes the entire 'AIEdit' wrapper node and its content.
 */
export function rejectAllAIEdit(editor: Editor) {
  const edits = editor.$doc.querySelectorAll("AIEdit")
  let tr = editor.state.tr
  for (const edit of edits.toReversed()) {
    tr = rejectAIEdit(editor, edit.pos, tr)
  }
  editor.view.dispatch(tr)
}

/**
 * Dispatches a ProseMirror transaction to accept a specific edit.
 * It replaces the 'AIEdit' wrapper node with its inner content.
 */
export function acceptAllAIEdit(editor: Editor) {
  const edits = editor.$doc.querySelectorAll("AIEdit")
  let tr = editor.state.tr
  for (const edit of edits.toReversed()) {
    tr = acceptAIEdit(editor, edit.pos, tr)
  }
  editor.view.dispatch(tr)
}
