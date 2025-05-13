"use client"

import { useState } from "react"
import Image from "next/image"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  const [slide, setSlide] = useState(0)

  return (
    <div className="flex h-screen">
      {children}
      <div className="hidden md:flex md:w-1/2 overflow-clip bg-[#010C29] relative">
        <div className={cn("h-full min-w-full animate-in slide-in-from-right fade-in", slide !== 0 && "hidden")}>
          <Image src="/slide-1.png" alt="slide 1" className="inset-0 w-full object-cover" fill unoptimized />
        </div>
        <div className={cn("h-full min-w-full animate-in slide-in-from-right fade-in", slide !== 1 && "hidden")}>
          <Image src="/slide-2.png" alt="slide 2" className="inset-0 w-full object-cover" fill unoptimized />
        </div>
        <div className={cn("h-full min-w-full animate-in slide-in-from-right fade-in", slide !== 2 && "hidden ")}>
          <Image src="/slide-3.png" alt="slide 2" className="inset-0 w-full object-cover" fill unoptimized />
        </div>
        <div className="absolute left-1/2 -translate-x-1/2 bottom-10 flex">
          <Button className="p-1 h-min w-min bg-transparent" onClick={() => setSlide(0)}>
            <span
              className={cn(
                "h-1.5 transition-all p-0 rounded-full",
                slide === 0 ? "w-6 bg-white hover:bg-white/90" : "w-1.5 bg-white/60 hover:bg-white/50",
              )}
            />
          </Button>
          <Button className="p-1 h-min w-min bg-transparent" onClick={() => setSlide(1)}>
            <span
              className={cn(
                "h-1.5 transition-all p-0 rounded-full",
                slide === 1 ? "w-6 bg-white hover:bg-white/90" : "w-1.5 bg-white/60 hover:bg-white/50",
              )}
            />
          </Button>
          <Button className="p-1 h-min w-min bg-transparent" onClick={() => setSlide(2)}>
            <span
              className={cn(
                "h-1.5 transition-all p-0 rounded-full",
                slide === 2 ? "w-6 bg-white hover:bg-white/90" : "w-1.5 bg-white/60 hover:bg-white/50",
              )}
            />
          </Button>
        </div>
      </div>
    </div>
  )
}
