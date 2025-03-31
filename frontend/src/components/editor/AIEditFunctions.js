import { toast } from "@/hooks/use-toast"
import { generateAIEditId } from "@/tiptap/extensions/AIEdit"
import { createNodeFromContent } from "@tiptap/core"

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

function applyInsertOperation(editor, htmlContent, position) {
  const { state, view, schema } = editor
  const tr = state.tr // Start a new transaction

  const editId = generateAIEditId()

  // Parse the incoming HTML content into ProseMirror nodes/fragment
  let nodeOrFragment
  try {
    nodeOrFragment = createNodeFromContent(htmlContent, schema, {
      parseOptions: {
        preserveWhitespace: "full", // Keep whitespace as AI likely intended it
      },
    })
    // Ensure the parsed content is suitable for the AISuggestion node (expects block+)
    if (!nodeOrFragment || (nodeOrFragment.isText && nodeOrFragment.text.trim() === "")) {
      console.warn("AI suggested empty or invalid content, skipping insertion.")
      return // Don't insert empty suggestions
    }
    // If it's a single inline node or text node without a wrapper, wrap it in a paragraph.
    if (nodeOrFragment.isText || nodeOrFragment.isInline) {
      nodeOrFragment = schema.nodes.paragraph.create({}, nodeOrFragment)
    }
  } catch (error) {
    console.error("Error parsing AI content HTML:", error, "HTML:", htmlContent)
    toast({
      title: "Error parsing AI content",
      description: "The AI generated content couldn't be processed.",
      variant: "destructive",
    })
    return
  }

  const editNode = schema.nodes.AIEdit.create({ "data-ai-edit-id": editId }, nodeOrFragment)
  tr.insert(position, editNode)

  // The aiSuggestionPlugin will detect the new node in its 'apply' state
  // and automatically add the necessary decorations in the next render cycle.
  view.dispatch(tr)
  console.log(`Inserted AI Edit with ID: ${editId} at position: ${position}`)
}

export function previewEdit(editor, editOperation) {
  const { edit_operation_type, content, json_pointer } = editOperation
  console.log("Previewing Edit operation:", editOperation)

  const positionInfo = pointerToPosition(editor, json_pointer)
  if (!positionInfo) {
    console.error("Could not find position for json_pointer:", json_pointer)
    return null
  }
  const { startPos, endPos } = positionInfo // Use appropriate position based on operation
  const range = { from: startPos, to: endPos }

  if (edit_operation_type === "replace") {
    editor
      .chain()
      .focus()
      .setTextSelection(range)
      .setMark("textStyle", {
        color: "#ef4444", // Red color for text to be replaced
      })
      .run()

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

    const docSizeAfter = editor.state.doc.content.size
    const insertedSize = docSizeAfter - docSizeBefore

    editor
      .chain()
      .focus()
      .setTextSelection({ from: beforePos, to: beforePos + insertedSize })
      .setMark("textStyle", {
        color: "#22c55e", // Green color for inserted replacement text
      })
      .run()
    // --- End of existing replace logic ---
  } else if (edit_operation_type === "insert") {
    applyInsertOperation(editor, content, startPos)
  } else if (edit_operation_type === "delete") {
    editor
      .chain()
      .focus()
      .setTextSelection(range)
      .setMark("textStyle", {
        color: "#ef4444", // Red color for deletion suggestion
      })
      .run()
  } else {
    console.error(`Unsupported edit operation type: ${edit_operation_type}`)
    return null
  }
}
