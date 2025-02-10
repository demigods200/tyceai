"use client"

import { useNavbarTitle } from "@/hooks/use-navbar-title"

export default function Navbar({ segment }) {
  const { getTitle } = useNavbarTitle()
  const title = getTitle(segment)

  if (["knowledge-base", "templates"].includes(segment)) {
    return null
  }

  return (
    <nav className="flex items-center bg-gray-50 h-14 border border-gray-200 backdrop-blur">
      <div className="w-full flex items-center justify-center px-4">
        <h1 className="text-xl font-semibold">{title}</h1>
      </div>
    </nav>
  )
}
