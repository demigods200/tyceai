import { Fragment } from "@tiptap/pm/model"
import { Plugin, PluginKey, Transaction } from "@tiptap/pm/state"
import { Decoration, DecorationSet } from "@tiptap/pm/view"

export const AIEditPluginKey = new PluginKey("AIEditPlugin")

/**
 * Finds all 'AIEdit' nodes within the document.
 * Iterates through the document tree and collects information about nodes
 * whose type name is 'AIEdit' and have a valid 'data-ai-edit-id' attribute.
 *
 * @param {import("@tiptap/pm/model").Node} doc - The ProseMirror document node.
 * @returns {Array<{id: string, pos: number, node: import("@tiptap/pm/model").Node}>} - Array of edit objects found.
 */
function findAIEdits(doc) {
  const edits = []
  doc.descendants((node, pos) => {
    if (node.type.name === "AIEdit") {
      const editId = node.attrs["data-ai-edit-id"]
      if (editId) {
        edits.push({
          id: editId,
          pos: pos,
          node: node,
        })
      } else {
        console.warn("Found AIEdit node without 'data-ai-edit-id' at position:", pos)
      }
      // Prevent descending further *into* this edit node contents/children
      return false
    }
    // Continue descending for other node types
    return true
  })
  return edits
}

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
    return // Stop if validation fails
  }

  // Find the insertion node *if it exists*
  const insertionNode = node.content.content.find((child) => child.type.name === "aiInsertion")
  let replacementContent = Fragment.empty // Default to empty
  if (insertionNode) {
    replacementContent = insertionNode.content // Use insertion content if it exists
  }
  let transaction = state.tr
  if (tr) {
    transaction = tr
  }
  // Replace the entire AIEdit node with the insertion content (or empty)
  transaction = transaction.replaceWith(pos, pos + node.nodeSize, replacementContent)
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

  console.log({ nodeType: node.type.name })
  if (!node || node.type.name !== "AIEdit") {
    console.warn(`AIEditPlugin: Node at pos ${pos} is not the expected edit. Cannot reject.`, node)
    return // Stop if validation fails
  }

  // Find the deletion node *if it exists*
  const deletionNode = node.content.content.find((child) => child.type.name === "aiDeletion")
  let replacementContent = Fragment.empty // Default to empty
  if (deletionNode) {
    replacementContent = deletionNode.content // Use deletion content (original) if it exists
  }
  let transaction = state.tr
  if (tr) {
    transaction = tr
  }
  // Replace the entire AIEdit node with the deletion content (or empty)
  transaction = transaction.replaceWith(pos, pos + node.nodeSize, replacementContent)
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
    tr = rejectAIEdit(editor.view, edit.pos - 1, tr)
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
    tr = acceptAIEdit(editor.view, edit.pos - 1, tr)
  }
  editor.view.dispatch(tr)
}

/**
 * Creates the DOM element structure for the Accept/Reject buttons widget.
 * This function builds the HTML buttons and sets up their 'onclick' event handlers.
 *
 * @param {number} pos - The starting position of the parent edit node. Used in button actions.
 * @param {string} id - The unique ID of the edit. Used in button actions and for the widget key.
 * @param {import("@tiptap/pm/view").EditorView} view - The editor view instance, passed to button actions for dispatching.
 * @returns {import("@tiptap/pm/view").Decoration} - A ProseMirror widget decoration containing the buttons.
 */
function createActionWidget(pos, id, view) {
  // Create the main container div for the buttons
  const widgetDOM = document.createElement("div")
  widgetDOM.className = "ai-edit-actions"
  widgetDOM.dataset.editId = id

  // Create the "Accept" button element
  const acceptBtn = document.createElement("button")
  acceptBtn.textContent = "Accept"
  acceptBtn.className = "edit-accept-btn"
  acceptBtn.type = "button" // Prevent default form submission behavior if used within a form
  // Set the click handler: prevent default and call the acceptEdit function
  acceptBtn.onclick = (e) => {
    e.preventDefault()
    acceptAIEdit(view, pos, id)
  }

  // Create the "Reject" button element
  const rejectBtn = document.createElement("button")
  rejectBtn.textContent = "Reject"
  rejectBtn.className = "edit-reject-btn"
  rejectBtn.type = "button"
  rejectBtn.onclick = (e) => {
    e.preventDefault()
    rejectAIEdit(view, pos, id)
  }

  widgetDOM.appendChild(rejectBtn)
  widgetDOM.appendChild(acceptBtn)

  // Add a 'mousedown' listener to the widget container.
  // This prevents the editor from losing focus or changing selection when the buttons are clicked.
  widgetDOM.addEventListener("mousedown", (e) => e.preventDefault())

  // pos + 1: Places the widget *inside* the rendered node element, right after its opening tag.
  //   side: -1 biases the widget towards the beginning of the node's content. Useful for CSS positioning (e.g., top-right).
  return Decoration.widget(pos + 1, widgetDOM, {
    key: `edit-widget-${id}`,
    side: -1,
    // ignoreSelection: true, // Uncomment if selection interaction becomes problematic
  })
}

/**
 * This plugin manages 2 AI Edit Decorations: Deletion/Insertion Highlight and Accept/Reject Buttons.
 * @param {object} options - Plugin configuration options.
 * @param {import("@tiptap/core").Editor} options.editor - The Tiptap editor instance. This is crucial for accessing the view.
 * @returns {Plugin} The configured ProseMirror plugin instance.
 */
export const AIEditPlugin = (options = {}) => {
  const { editor } = options

  if (!editor) {
    console.error("AIEdit Plugin requires the editor instance, but none was provided.")
    // Return a minimal, inactive plugin to avoid crashing Tiptap initialization
    return new Plugin({})
  }

  return new Plugin({
    key: AIEditPluginKey,

    state: {
      // Initializes the plugin's state when the editor is created.
      // Scans the initial document content to find any existing edit nodes.
      init(_config, { doc }) {
        return { edits: findAIEdits(doc) }
      },

      // Updates the plugin's state after a transaction has been applied.
      // If the document changed, it rescans the document to get the current list of edits.
      apply(tr, pluginState, oldState, newState) {
        // If the transaction didn't change the document content, keep the existing state.
        if (!tr.docChanged) {
          return pluginState
        }
        return { edits: findAIEdits(newState.doc) }
      },
    },

    props: {
      // This function is called whenever the view needs to redraw decorations.
      decorations(state) {
        const { doc } = state
        const pluginState = this.getState(state)

        // If state is not ready or there are no edits, return an empty set
        if (!pluginState?.edits || pluginState.edits.length === 0) {
          return DecorationSet.empty
        }

        const { edits } = pluginState
        const activeDecorations = []

        // `view` is crucially required for the action buttons to dispatch transactions.
        const view = editor.view
        if (!view) {
          console.error("AIEditPlugin: Editor view instance is not available in decorations prop.")
          return DecorationSet.empty
        }

        edits.forEach(({ id, pos, node }) => {
          if (!id) return

          activeDecorations.push(
            Decoration.node(pos, pos + node.nodeSize, { class: "ai-edit-highlight" }, { key: `edit-node-${id}` }),
          )
          activeDecorations.push(createActionWidget(pos, id, view))
        })

        return DecorationSet.create(doc, activeDecorations)
      },
    },
  })
}
