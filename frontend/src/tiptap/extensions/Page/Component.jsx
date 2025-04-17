import { NodeViewContent, NodeViewWrapper, useCurrentEditor } from "@tiptap/react"

import EditorContextMenu from "@/components/editor/EditorContextMenu"
import { ContextMenu, ContextMenuTrigger } from "@/components/ui/context-menu"
import { pageBreakPluginKey } from "./page-break-plugin"

export default function Component(props) {
  const { editor } = useCurrentEditor()
  const { marginTop, marginBottom, marginLeft, marginRight, pageHeight, pageWidth } = props.node.attrs
  // const state = pageBreakPluginKey.getState(editor.state)
  // const noOfPages = state.noOfPages
  // const minHeight = noOfPages === 1 ? pageHeight : noOfPages * pageHeight - marginTop - marginBottom

  return (
    <NodeViewWrapper>
      <ContextMenu>
        <ContextMenuTrigger>
          <section
            className="border border-neutral-200 my-4 bg-white mx-auto font-serif select-none overflow-x-hidden"
            style={{
              minHeight: pageHeight,
              width: pageWidth,
              overflowX: "clip",
              color: "black",
              fontFamily: "Times New Roman",
              userSelect: "none",
            }}>
            <NodeViewContent
              style={{
                marginTop,
                marginBottom,
                marginLeft,
                marginRight,
              }}
            />
          </section>
        </ContextMenuTrigger>
        <EditorContextMenu />
      </ContextMenu>
    </NodeViewWrapper>
  )
}
