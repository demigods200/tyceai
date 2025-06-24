import { Inter } from "next/font/google"

import "@/fonts/aptos"
import "./globals.css"
import "abortcontroller-polyfill"

import QueryProvider from "@/providers/query-provider"
import { TabStoreProvider } from "@/providers/tab-provider"

import { PostHogProvider } from "@/components/PostHogProvider"
import { Toaster as SonnerToaster } from "@/components/ui/sonner"

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
})

export const metadata = {
  title: "Tyce - AI Agent for documents",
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
    <html lang="en" className="**:scroll-smooth">
      <body className={`${inter.className} ${inter.variable} antialiased overscroll-none`}>
        <PostHogProvider>
          <QueryProvider>
            <TabStoreProvider>
              {children}
              <SonnerToaster closeButton={true} />
            </TabStoreProvider>
          </QueryProvider>
        </PostHogProvider>
      </body>
    </html>
  )
}
