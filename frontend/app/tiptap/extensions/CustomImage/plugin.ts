import { Plugin, PluginKey, type PluginView } from "@tiptap/pm/state"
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

type ImagePluginStateEvent =
  | {
      type: "set_images"
      data: { images: ImageState[] }
    }
  | {
      type: "add_image"
      data: { image: ImageState }
    }

const setImages = (images: ImageState[]): ImagePluginStateEvent => ({
  type: "set_images",
  data: { images },
})

const addImage = (image: ImageState): ImagePluginStateEvent => ({
  type: "add_image",
  data: { image },
})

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
          const decoration = Decoration.inline(pos, pos + node.nodeSize, { class: "loading" })
          decorations.push(decoration)
          images.push({ key, from: pos, to: pos + node.nodeSize, status: "pending" })
        }
      })
      return {
        images,
        decorations: DecorationSet.create(doc, decorations),
      }
    },
    apply: (tr, old, oldState) => {
      const event: ImagePluginStateEvent | undefined = tr.getMeta(s3ImagePluginKey)

      if (!event) {
        const val = s3ImagePluginKey.getState(oldState)!

        return {
          ...val,
          decorations: val?.decorations.map(tr.mapping, tr.doc),
        }
      }

      switch (event.type) {
        case "set_images":
          return {
            images: event.data.images,
            decorations: DecorationSet.create(
              tr.doc,
              event.data.images.map((img) => Decoration.inline(img.from, img.to, { class: img.status })),
            ),
          }
        case "add_image":
          return old
      }
    },
  },
  props: {
    decorations(state) {
      return s3ImagePluginKey.getState(state)?.decorations
    },
  },
  view(view) {
    let controller = new AbortController()
    const pluginView: PluginView = {
      update(view) {
        const { images = [] } = s3ImagePluginKey.getState(view.state) ?? {}
        const keys = images.filter((image) => image.status === "pending").map((image) => image.key)
        if (!keys.length) {
          return
        }
        let tr = view.state.tr.setMeta(
          s3ImagePluginKey,
          setImages(images.map((image) => (keys.includes(image.key) ? { ...image, status: "loading" } : image))),
        )
        tr.setMeta("addToHistory", false)
        view.dispatch(tr)
        apiClient
          .post(`document/image-url`, { json: { keys }, signal: controller.signal })
          .json<Record<string, string>>()
          .then((response) => {
            let tr = view.state.tr.setMeta("preventSave", true)
            tr.setMeta("addToHistory", false)
            tr.setMeta(
              s3ImagePluginKey,
              setImages(images.map((image) => (keys.includes(image.key) ? { ...image, status: "success" } : image))),
            )
            view.dispatch(tr)
            for (const image of images) {
              if (!keys.includes(image.key)) {
                continue
              }
              tr.setNodeAttribute(image.from, "src", response[image.key])
            }
            tr.setMeta("addToHistory", false)
            view.dispatch(tr)
          })
          .catch(() => {
            let tr = view.state.tr.setMeta(
              s3ImagePluginKey,
              setImages(images.map((image) => (keys.includes(image.key) ? { ...image, status: "error" } : image))),
            )
            tr.setMeta("addToHistory", false)
            view.dispatch(tr)
          })
      },
      destroy() {
        controller.abort()
      },
    }
    pluginView.update?.(view, view.state)
    return pluginView
  },
})
