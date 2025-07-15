import Mention from "@tiptap/extension-mention"

const CustomMention = Mention.extend({
  selectable: true,
  addKeyboardShortcuts: () => ({
    Backspace: ({ editor }) => {
      const { $anchor, anchor } = editor.state.selection
      if (!editor.isActive("mention") && $anchor.nodeBefore?.type.name === "mention") {
        return editor.commands.setNodeSelection(anchor - 1)
      }
      return false
    },
  }),
})

export default CustomMention
