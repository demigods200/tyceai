import { startTransition, StrictMode } from "react"
import * as Sentry from "@sentry/react-router"
import { hydrateRoot } from "react-dom/client"
import { HydratedRouter } from "react-router/dom"

import "abortcontroller-polyfill"

import { initializeLogfire } from "./lib/logfire"

Sentry.init({
  dsn: import.meta.env.VITE_SENTRY_DSN,
  environment: import.meta.env.VITE_ENVIRONMENT,
  tracesSampleRate: 1.0, // Capture 100% of the transactions
  sendDefaultPii: true,
  _experiments: {
    enableLogs: true,
  },
  integrations: [
    Sentry.reactRouterTracingIntegration(),
    Sentry.consoleLoggingIntegration({ levels: ["log", "error", "warn"] }),
  ],
})

initializeLogfire()

startTransition(() => {
  hydrateRoot(
    document,
    <StrictMode>
      <HydratedRouter />
    </StrictMode>,
  )
})
