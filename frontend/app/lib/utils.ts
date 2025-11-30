import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function kebabize(str: string) {
  return str.replace(/[A-Z]+(?![a-z])|[A-Z]/g, ($, ofs) => (ofs ? "-" : "") + $.toLowerCase())
}

export function getOS() {
  if (navigator.userAgent.indexOf("Win") != -1) return "Windows"
  if (navigator.userAgent.indexOf("Mac") != -1) return "MacOS"
  if (navigator.userAgent.indexOf("X11") != -1) return "UNIX"
  if (navigator.userAgent.indexOf("Linux") != -1) return "Linux"
}
