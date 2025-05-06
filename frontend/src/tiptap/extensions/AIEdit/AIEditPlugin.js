import { createNodeFromContent } from "@tiptap/core"
import { Fragment } from "@tiptap/pm/model"
import { Transaction } from "@tiptap/pm/state"

/**
 * Dispatches a ProseMirror transaction to accept a specific edit.
 * It replaces the 'AIEdit' wrapper node with its inner content.
 *
 * @param {import("@tiptap/pm/view").EditorView} view - The editor view instance, needed to dispatch transactions.
 * @param {number} pos - The starting position of the edit node to accept.
 * @param {Transaction=} tr - Transaction to append operations
 */
export function acceptAIEdit(view, pos, tr = undefined) {
  const { state } = view
  const node = state.doc.nodeAt(pos)

  if (!node || node.type.name !== "AIEdit") {
    console.warn(`AIEditPlugin: Node at pos ${pos} is not the expected edit. Cannot accept.`, node)
    return tr // Stop if validation fails
  }

  const changesNode = document.createElement("div")
  changesNode.innerHTML = node.attrs.changes

  changesNode.querySelectorAll(`[id]`).forEach((el) => {
    el.removeAttribute("id")
  })

  changesNode.querySelectorAll("del").forEach((del) => {
    del.outerHTML = ""
  })
  changesNode.querySelectorAll("ins").forEach((ins) => {
    ins.outerHTML = ins.innerHTML
  })

  let content
  if (changesNode.innerHTML) {
    content = createNodeFromContent(changesNode.innerHTML, view.state.schema)
  } else {
    content = Fragment.empty
  }

  let transaction = state.tr
  if (tr) {
    transaction = tr
  }
  // Replace the entire AIEdit node with the insertion content (or empty)
  transaction = transaction.replaceWith(pos, pos + node.nodeSize, content)
  // If tr is passed do not dispatch it. Used for bulk operations
  if (!tr) {
    view.dispatch(transaction)
  }
  return transaction
}

/**
 * Dispatches a ProseMirror transaction to reject a specific edit.
 * It deletes the entire 'AIEdit' wrapper node and its content.
 *
 * @param {import("@tiptap/pm/view").EditorView} view - The editor view instance, needed to dispatch transactions.
 * @param {number} pos - The starting position of the edit node to accept.
 * @param {Transaction=} tr - Transaction to append operations
 */
export function rejectAIEdit(view, pos, tr = undefined) {
  const { state } = view
  const node = state.doc.nodeAt(pos)

  if (!node || node.type.name !== "AIEdit") {
    console.warn(`AIEditPlugin: Node at pos ${pos} is not the expected edit. Cannot reject.`, node)
    return tr // Stop if validation fails
  }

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

  let transaction = state.tr
  if (tr) {
    transaction = tr
  }
  // Replace the entire AIEdit node with the deletion content (or empty)
  transaction = transaction.replaceWith(pos, pos + node.nodeSize, content)
  transaction.setMeta("preventSave", true)
  // If tr is passed do not dispatch it. Used for bulk operations
  if (!tr) {
    view.dispatch(transaction)
  }
  return transaction
}

/**
 * Dispatches a ProseMirror transaction to reject all the edits.
 * It deletes the entire 'AIEdit' wrapper node and its content.
 *
 * @param {import("@tiptap/core").Editor} editor - The editor instance, needed to dispatch transactions.
 */
export function rejectAllAIEdit(editor) {
  const edits = editor.$doc.querySelectorAll("AIEdit")
  let tr = editor.state.tr
  for (const edit of edits.toReversed()) {
    tr = rejectAIEdit(editor.view, edit.pos, tr)
  }
  editor.view.dispatch(tr)
}

/**
 * Dispatches a ProseMirror transaction to accept a specific edit.
 * It replaces the 'AIEdit' wrapper node with its inner content.
 *
 * @param {import("@tiptap/core").Editor} editor - The editor instance, needed to dispatch transactions.
 */
export function acceptAllAIEdit(editor) {
  const edits = editor.$doc.querySelectorAll("AIEdit")
  let tr = editor.state.tr
  for (const edit of edits.toReversed()) {
    tr = acceptAIEdit(editor.view, edit.pos, tr)
  }
  editor.view.dispatch(tr)
}
