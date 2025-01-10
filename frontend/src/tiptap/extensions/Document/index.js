import Document from "@tiptap/extension-document"

const CustomDocument = Document.extend({
  addNodeView() {
    return null
  },
  content: "page+",
  topNode: false,
  selectable: false,
})

export default CustomDocument
