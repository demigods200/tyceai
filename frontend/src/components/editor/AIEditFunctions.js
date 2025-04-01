import { toast } from "@/hooks/use-toast"
import { generateAIEditId } from "@/tiptap/extensions/AIEdit"
import { createNodeFromContent } from "@tiptap/core"

/**
 * Applies an AI edit operation (insert, delete, or replace) to the document.
 * Conditionally creates AIDeletion/AIInsertion nodes based on content,
 * wraps them in an AIEdit node (if at least one operation has content),
 * and replaces content within the specified range.
 */
export function applyEditOperation(editor, operation) {
  const { state, view, schema } = editor
  const { delete_operation, insert_operation, range } = operation

  // --- 1. Validate Range ---
  if (range?.from == null || range?.to == null || range.from < 0 || range.to < range.from) {
    console.error("Invalid range provided for AI edit:", range)
    toast({ title: "Edit Error", description: "Invalid edit range received.", variant: "destructive" })
    return
  }
  if (range.to > state.doc.content.size) {
    console.error("Edit range exceeds document size:", range, "Doc size:", state.doc.content.size)
    toast({ title: "Edit Error", description: "Edit range is outside document.", variant: "destructive" })
    return
  }

  const tr = state.tr
  const editId = generateAIEditId()
  const childrenNodes = [] // Array to hold actual child nodes

  // --- 2. Conditionally Prepare Deletion Node ---
  let deletionNode = null
  const deleteHtml = delete_operation?.content || ""
  if (deleteHtml.trim() !== "") {
    try {
      const deletionContent = createNodeFromContent(deleteHtml, schema, {
        parseOptions: { preserveWhitespace: "full" },
      })
      // Only create node if parsing resulted in actual content
      if (deletionContent && (!deletionContent.isText || deletionContent.textContent.trim())) {
        deletionNode = schema.nodes.aiDeletion.create({}, deletionContent)
        childrenNodes.push(deletionNode) // Add to children list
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

  // --- 3. Conditionally Prepare Insertion Node ---
  let insertionNode = null
  const insertHtml = insert_operation?.content || ""
  if (insertHtml.trim() !== "") {
    try {
      const insertionContent = createNodeFromContent(insertHtml, schema, {
        parseOptions: { preserveWhitespace: "full" },
      })
      if (insertionContent && (!insertionContent.isText || insertionContent.textContent.trim())) {
        insertionNode = schema.nodes.aiInsertion.create({}, insertionContent)
        childrenNodes.push(insertionNode) // Add to children list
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

  // --- 4. Check if any operation produced content ---
  if (childrenNodes.length === 0) {
    console.warn("AI Edit resulted in no content for deletion or insertion. Aborting edit application.")
    toast({ title: "Empty Edit", description: "The AI edit didn't contain any changes.", variant: "warning" })
    return // Don't apply an empty edit
  }

  // --- 5. Create the Main AIEdit Node ---
  // Pass the conditionally populated childrenNodes array
  const aiEditNode = schema.nodes.AIEdit.create(
    { "data-ai-edit-id": editId },
    childrenNodes, // Array contains [deletion], [insertion], or [deletion, insertion]
  )

  // --- 6. Replace Content in Range ---
  tr.replaceWith(range.from, range.to, aiEditNode)

  // --- 7. Dispatch ---
  view.dispatch(tr)
  console.log(
    `Applied AI Edit (ID: ${editId}) with children: ${childrenNodes.map((n) => n.type.name).join(", ")} at range [${range.from}, ${range.to}]`,
  )
}
