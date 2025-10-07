import { getWebAutoInstrumentations } from "@opentelemetry/auto-instrumentations-web"
import * as logfire from "@pydantic/logfire-browser"

export function initializeLogfire() {
  if (typeof window === "undefined") return

  const environment = import.meta.env.VITE_ENVIRONMENT || "local"

  if (environment === "local") {
    console.log("Logfire browser tracing disabled in local environment")
    return
  }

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
