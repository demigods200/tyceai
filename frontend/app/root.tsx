import { Buffer } from "buffer"
import * as Sentry from "@sentry/react-router"
import { isRouteErrorResponse, Links, Meta, Outlet, Scripts, ScrollRestoration } from "react-router"

import { Toaster as SonnerToaster } from "@/components/ui/sonner"
import type { Route } from "./+types/root"
import LoadingOverlay from "./components/ui/loading-overlay"
import PostHogProvider from "./providers/posthog-provider"
import QueryProvider from "./providers/query-provider"

import "./app.css"

globalThis.Buffer = Buffer

export const links: Route.LinksFunction = () => [
  // https://rsms.me/inter/#usage
  {
    rel: "preconnect",
    href: "https://rsms.me/",
  },
  {
    rel: "stylesheet",
    href: "https://rsms.me/inter/inter.css",
  },
  {
    rel: "icon",
    href: "/favicon.ico",
  },
  {
    rel: "icon",
    href: "/favicon-16x16.png",
    sizes: "16x16",
    type: "image/png",
  },
  {
    rel: "icon",
    href: "/favicon-32x32.png",
    sizes: "32x32",
    type: "image/png",
  },
  {
    rel: "apple-touch-icon",
    href: "/apple-icon.png",
  },
]

export const meta: Route.MetaFunction = () => [
  {
    title: "Tyce - AI Agent for documents",
  },
  {
    name: "description",
    content: "Generate and edit documents with AI",
  },
]

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <Meta />
        <Links />
      </head>
      <body>
        <PostHogProvider>
          <QueryProvider>
            {children}
            <ScrollRestoration />
            <Scripts />
            <SonnerToaster closeButton={true} />
          </QueryProvider>
        </PostHogProvider>
      </body>
    </html>
  )
}

export default function App() {
  return <Outlet />
}

export function HydrateFallback() {
  return <LoadingOverlay />
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  let message = "Oops!"
  let details = "An unexpected error occurred."
  let stack: string | undefined

  if (isRouteErrorResponse(error)) {
    message = error.status === 404 ? "404" : "Error"
    details = error.status === 404 ? "The requested page could not be found." : error.statusText || details
  } else if (error && error instanceof Error) {
    Sentry.captureException(error)
    if (import.meta.env.DEV) {
      details = error.message
      stack = error.stack
    }
  }

  if (import.meta.env.VITE_ENVIRONMENT === "dev") {
    return (
      <main className="pt-16 p-4 container mx-auto">
        <h1>{message}</h1>
        <p>{details}</p>
        {stack && (
          <pre className="w-full p-4 overflow-x-auto">
            <code>{stack}</code>
          </pre>
        )}
      </main>
    )
  }

  return (
    <main className="flex flex-col items-center justify-center min-h-screen">
      <div className="bg-white shadow-lg rounded-xl p-8 flex flex-col items-center max-w-md w-full">
        <h1 className="text-2xl font-bold mb-2 text-gray-800">Something went wrong</h1>
        <p className="mb-6 text-center text-gray-600">
          Our team has been notified. Please try again if the issue persists.
        </p>
        <button
          className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded transition-colors font-medium"
          onClick={() => window.location.reload()}>
          Reload page
        </button>
      </div>
    </main>
  )
}
