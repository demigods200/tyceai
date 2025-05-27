"use client"

import { Spinner } from "./spinner"

const LoadingOverlay: React.FC<{ text?: string }> = ({ text = "Loading..." }) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-white bg-opacity-80">
      <div className="flex flex-col items-center gap-4">
        <Spinner className="w-12 h-12 text-primary" aria-label="Loading" />
        <span className="text-lg font-medium text-[#333]">{text}</span>
      </div>
    </div>
  )
}

export default LoadingOverlay
