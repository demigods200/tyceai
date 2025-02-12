import { create } from "zustand"

const getDefaultTitle = (segment) => {
  switch (segment) {
    case "chat":
      return "New Project"
    default:
      return null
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
