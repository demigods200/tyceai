import { create } from "zustand"

const getDefaultTitle = (segment) => {
  switch (segment) {
    case "chat":
      return null // Chat page manages its own title
    case "home":
      return "New Project"
    case "knowledge-base":
      return "Knowledge Base"
    case "templates":
      return "Templates"
    default:
      return "New Page"
  }
}

export const useNavbarTitle = create((set, get) => ({
  title: null,
  setTitle: (title) => set({ title }),
  getTitle: (segment) => {
    const currentTitle = get().title
    return currentTitle || getDefaultTitle(segment)
  },
}))
