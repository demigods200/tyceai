import { reactRouter } from "@react-router/dev/vite"
import { sentryReactRouter, type SentryReactRouterBuildOptions } from "@sentry/react-router"
import tailwindcss from "@tailwindcss/vite"
import { defineConfig } from "vite"
import tsconfigPaths from "vite-tsconfig-paths"

const sentryConfig: SentryReactRouterBuildOptions = {
  org: "tyce-cs",
  project: "javascript-nextjs",
  authToken: process.env.SENTRY_AUTH_TOKEN,
  reactComponentAnnotation: {
    enabled: true,
  },
  telemetry: false,
}

export default defineConfig((config) => ({
  server: {
    allowedHosts: [".tyce.ai"],
  },
  ssr: {
    noExternal: ["html-diff-ts"],
  },
  plugins: [tailwindcss(), reactRouter(), tsconfigPaths(), sentryReactRouter(sentryConfig, config)],
  resolve: {
    alias: {
      "@tabler/icons-react": "@tabler/icons-react/dist/esm/icons/index.mjs",
    },
  },
  define: {
    global: {},
  },
  sentryConfig,
}))
