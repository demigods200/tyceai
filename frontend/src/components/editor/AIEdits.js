/**
 * Parse a JSON pointer like "/content/0/content/11" into an array of indices [0, 11]
 */
function parseJsonPointer(pointer) {
  return pointer
    .split("/")
    .filter(Boolean)
    .map((index) => parseInt(index, 10))
    .filter((num) => !isNaN(num))
}

/**
 * Return the start position and node size of the node that is referenced by the json_pointer by doing a depth-first search on the JSON tree.
 *
 * @param {Editor} editor - The Tiptap editor instance
 * @param {string} pointer - JSON pointer (e.g., "/content/0/content/11")
 * @returns {Object|null} - Object with start position and node size, or null if node does not exist at path
 */
export function pointerToPosition(editor, pointer) {
  const indices = parseJsonPointer(pointer)
  let node = editor.state.doc
  let pos = 0

  for (let i = 0; i < indices.length; i++) {
    const index = indices[i]

    // Check if this index exists in the current node
    if (index >= node.childCount) {
      console.warn(`Invalid path: index ${index} out of bounds`)
      return null
    }

    // Add positions of all previous siblings
    for (let j = 0; j < index; j++) {
      pos += node.child(j).nodeSize
    }

    // Move position inside this node (+1 for the opening tag)
    pos += 1

    // If we're at the last index, return the position and node info
    if (i === indices.length - 1) {
      const targetNode = node.child(index)
      return {
        startPos: pos,
        nodeSize: targetNode.nodeSize,
        endPos: pos + targetNode.nodeSize - 1, // -1 because nodeSize includes the node itself
      }
    }

    // Otherwise, descend into the child
    node = node.child(index)
  }

  return null
}

export function previewEdit(editor, editOperation) {
  const { edit_operation_type, content, json_pointer } = editOperation
  console.log("Edit operation:", editOperation)

  const { startPos, endPos } = pointerToPosition(editor, json_pointer)
  if (!startPos || !endPos) return null
  const range = { from: startPos, to: endPos }

  if (edit_operation_type === "replace") {
    editor
      .chain()
      .focus()
      .setTextSelection(range)
      .setMark("textStyle", {
        color: "#ef4444", // Red color
      })
      .run()

    // Get document size before insert
    const beforePos = range.to
    const docSizeBefore = editor.state.doc.content.size

    editor
      .chain()
      .focus()
      .insertContentAt(beforePos, content, {
        updateSelection: false,
        parseOptions: {
          preserveWhitespace: "full",
        },
      })
      .run()

    // Calculate inserted content size by comparing document sizes
    const docSizeAfter = editor.state.doc.content.size
    const insertedSize = docSizeAfter - docSizeBefore

    editor
      .chain()
      .focus()
      .setTextSelection({ from: beforePos, to: beforePos + insertedSize })
      .setMark("textStyle", {
        color: "#22c55e", // Green color
      })
      .run()
  } else if (edit_operation_type === "insert") {
    const beforePos = range.to
    const docSizeBefore = editor.state.doc.content.size

    editor
      .chain()
      .focus()
      .insertContentAt(beforePos, content, {
        updateSelection: false,
        parseOptions: {
          preserveWhitespace: "full",
        },
      })
      .run()

    // Calculate inserted content size by comparing document sizes
    const docSizeAfter = editor.state.doc.content.size
    const insertedSize = docSizeAfter - docSizeBefore

    editor
      .chain()
      .focus()
      .setTextSelection({ from: beforePos, to: beforePos + insertedSize })
      .setMark("textStyle", {
        color: "#22c55e", // Green color
      })
      .run()
  } else if (edit_operation_type === "delete") {
    editor
      .chain()
      .focus()
      .setTextSelection(range)
      .setMark("textStyle", {
        color: "#ef4444", // Red color
      })
      .run()
  } else {
    console.error(`Unsupported edit operation type: ${edit_operation_type}`)
    return null
  }
}
