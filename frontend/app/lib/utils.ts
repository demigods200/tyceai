import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function throttle<T extends (...args: any[]) => any>(func: T, timeout = 300) {
  let wait = false

  return (...args: Parameters<T>): ReturnType<T> | undefined => {
    if (wait) {
      return
    }
    const result = func(...args)
    wait = true
    setTimeout(() => {
      wait = false
    }, timeout)
    return result
  }
}
