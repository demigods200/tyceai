import { Inter } from "next/font/google"

import "./globals.css"

import { Toaster as SonnerToaster } from "@/components/ui/sonner"
import { Toaster } from "@/components/ui/toaster"
import QueryProvider from "@/lib/query-providers"

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
})

export const metadata = {
  title: "Tyce - vibe writing with AI",
  description: "Generate and edit documents with AI",
  icons: {
    icon: [
      { url: "/favicon.ico" },
      { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
    ],
    other: [{ rel: "apple-touch-icon", url: "/apple-icon.png" }],
  },
}

export default function RootLayout({ children }) {
  return (
    <html lang="en" className="[&_*]:scroll-smooth">
      <body className={`${inter.className} antialiased`}>
        <QueryProvider>
          {children}
          <Toaster />
          <SonnerToaster closeButton={true} />
        </QueryProvider>
      </body>
    </html>
  )
}
