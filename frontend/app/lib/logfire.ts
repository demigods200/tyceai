import { getWebAutoInstrumentations } from "@opentelemetry/auto-instrumentations-web"
import * as logfire from "@pydantic/logfire-browser"

function captureGlobalErrors() {
  window.addEventListener("error", (event: ErrorEvent) => {
    try {
      logfire.reportError("Unhandled error", event.error || new Error(event.message), {
        message: event.message,
        filename: event.filename,
        lineno: event.lineno,
        colno: event.colno,
        type: "error",
      })
    } catch (e) {
      // Silently fail
    }
  })

  window.addEventListener("unhandledrejection", (event: PromiseRejectionEvent) => {
    try {
      const error = event.reason instanceof Error ? event.reason : new Error(String(event.reason))

      logfire.reportError("Unhandled promise rejection", error, {
        reason: event.reason,
        type: "unhandledrejection",
      })
    } catch (e) {
      // Silently fail
    }
  })
}

export function initializeLogfire() {
  if (typeof window === "undefined") return

  const environment = import.meta.env.VITE_ENVIRONMENT || "local"

  if (environment === "local") {
    console.log("Logfire browser tracing disabled in local environment")
    return
  }
  captureGlobalErrors()

  const proxyUrl = `${import.meta.env.VITE_API_URL}/logfire-proxy`

  logfire.configure({
    traceUrl: proxyUrl,
    serviceName: "frontend",
    serviceVersion: "0.1.0",
    instrumentations: [getWebAutoInstrumentations()],
    // if useful, enable OTEL debug logs of generated spans
    diagLogLevel: environment === "dev" ? logfire.DiagLogLevel.DEBUG : logfire.DiagLogLevel.NONE,
  })
}
