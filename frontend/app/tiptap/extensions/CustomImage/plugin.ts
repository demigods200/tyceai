import { Plugin, PluginKey } from "@tiptap/pm/state"
import { Decoration, DecorationSet } from "@tiptap/pm/view"

import apiClient from "@/lib/ky"

type ImageState = {
  key: string
  status: "pending" | "loading" | "error" | "success"
  from: number
  to: number
  url?: string
}

type ImagePluginState = {
  images: ImageState[]
  decorations: DecorationSet
}

const s3ImagePluginKey = new PluginKey<ImagePluginState>("s3ImagePluginKey")

export const s3ImagePlugin = new Plugin<ImagePluginState>({
  key: s3ImagePluginKey,
  state: {
    init: (_, { doc }) => {
      const images: ImageState[] = []
      const decorations: Decoration[] = []
      doc.descendants((node, pos) => {
        if (node.type.name === "image") {
          const { key } = node.attrs
          const decoration = Decoration.inline(pos, pos + node.nodeSize, { class: "is-loading" })
          decorations.push(decoration)
          images.push({ key, from: pos, to: pos + node.nodeSize, status: "pending" })
        }
      })
      return {
        images,
        decorations: DecorationSet.create(doc, decorations),
      }
    },
    apply: (tr, old) => {
      const update = tr.getMeta(s3ImagePluginKey)
      if (update) {
        const images: ImageState[] = old.images.map((img) => (img.key === update.key ? update : img))
        return {
          images,
          decorations: DecorationSet.create(
            tr.doc,
            images.map((img) => Decoration.inline(img.from, img.to, { src: img.url, class: img.status })),
          ),
        }
      }
      return old
    },
  },
  props: {
    decorations(state) {
      return s3ImagePluginKey.getState(state)?.decorations
    },
  },
  view() {
    let controller = new AbortController()
    return {
      update(view) {
        const { images = [] } = s3ImagePluginKey.getState(view.state) ?? {}
        const keys = []
        for (const image of images) {
          if (!image.status || image.status !== "pending") {
            continue
          }
          keys.push(image.key)
          let tr = view.state.tr.setMeta(s3ImagePluginKey, {
            ...image,
            status: "loading",
            // TODO: add css for loading status
          })
          view.dispatch(tr)
        }
        if (!keys.length) {
          return
        }
        apiClient
          .post(`document/image-url`, { json: { keys } })
          .json<Record<string, string>>()
          .then((response) => {
            for (const image of images) {
              let tr = view.state.tr.setMeta(s3ImagePluginKey, {
                ...image,
                status: "success",
                url: response[image.key],
              })
              view.dispatch(tr)
            }
          })
      },
      destroy() {
        controller.abort()
      },
    }
  },
})
