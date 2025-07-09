import type { Editor } from "@tiptap/core"
import type { Node } from "@tiptap/pm/model"
import { Plugin, PluginKey } from "@tiptap/pm/state"
import { Decoration, DecorationSet } from "@tiptap/pm/view"

type BreakPoint = {
    pos: number
    pageNo: number
}

type PageProps = {
    pageWidth: number
    pageHeight: number
    marginTop: number
    marginBottom: number
    marginLeft: number
    marginRight: number
}


function findBreaks(_editor: Editor, doc: Node) {
  const breakPoints: BreakPoint[] = []
  let height = 0

  const { marginTop, marginBottom, pageHeight } = doc.child(0).attrs // page attrs
  const maxHeight = pageHeight - marginTop - marginBottom
  doc.descendants((node, pos, _parent, _index) => {
    // if (node.type.name === "hardBreak") {
    //   breaksPoints.push({ pos })
    //   height = 0
    // }
    if (["tableRow", "paragraph", "heading", "image"].includes(node.type.name)) {
      const domNode = document.getElementById(node.attrs.id)
      const nodeHeight = domNode?.clientHeight ?? 21
      height += nodeHeight
      if (height >= maxHeight) {
        breakPoints.push({ pageNo: breakPoints.length + 1, pos })
        height = nodeHeight
      }
    }
    if (["tableRow"].includes(node.type.name)) {
      return false
    }
    return true
  })
  return breakPoints
}

function createPageBreak(breakPoint: BreakPoint, { pageWidth, marginTop, marginBottom }: PageProps) {
  return () => {
    const pageBreak = document.createElement("span")
    pageBreak.id = `pageBreak-${breakPoint.pageNo}`
    pageBreak.style.display = "inline-block"
    pageBreak.style.backgroundColor = "white"
    pageBreak.style.height = "12px"
    pageBreak.style.width = `${pageWidth * 3}px`
    pageBreak.style.marginLeft = `-150%`
    pageBreak.style.marginBottom = `${marginTop}px`
    pageBreak.style.marginTop = `${marginBottom}px`
    pageBreak.style.borderBlock = "1px solid #e5e5e5"
    return pageBreak
  }
}

export const pageBreakPluginKey = new PluginKey("pageBreak")

export const pageBreakPlugin = (editor: Editor) =>
  new Plugin({
    key: pageBreakPluginKey,
    state: {
      init(_config, editorState) {
        const decors = findBreaks(editor, editorState.doc).map((breakPoint, index) =>
          Decoration.widget(breakPoint.pos, createPageBreak(breakPoint, editorState.doc.child(0).attrs as PageProps), {
            key: `page-${index}`,
            side: -1,
          }),
        )
        return {
          noOfPages: decors.length + 1,
          decorations: DecorationSet.create(editorState.doc, decors),
        }
      },
      apply(tr, _old) {
        // if (!tr.docChanged) {
        //   return old
        // }
        const decors = findBreaks(editor, tr.doc).map((breakPoint, index) =>
          Decoration.widget(breakPoint.pos, createPageBreak(breakPoint, tr.doc.child(0).attrs as PageProps), {
            key: `page-${index}`,
            side: -1,
          }),
        )
        return {
          noOfPages: decors.length + 1,
          decorations: DecorationSet.create(tr.doc, decors),
        }
      },
    },
    props: {
      decorations(state) {
        return this.getState(state)?.decorations
      },
    },
  })
