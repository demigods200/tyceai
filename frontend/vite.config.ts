import { reactRouter } from "@react-router/dev/vite"
import { sentryReactRouter, type SentryReactRouterBuildOptions } from "@sentry/react-router"
import tailwindcss from "@tailwindcss/vite"
import removeAttr from "remove-attr"
import { defineConfig } from "vite"
import tsconfigPaths from "vite-tsconfig-paths"

const sentryConfig: SentryReactRouterBuildOptions = {
  org: "tyce-cs",
  project: "typescript-react-router",
  authToken: process.env.SENTRY_AUTH_TOKEN,
  reactComponentAnnotation: {
    enabled: true,
  },
  telemetry: false,
}

export default defineConfig((config) => ({
  server: {
    host: "0.0.0.0",
    allowedHosts: [".tyce.ai"],
    watch: {
      ignored: ["**/tests/**", "**/e2e/**", "**/playwright/**", "**/playwright-report/**", "**/test-results/**"],
    },
  },
  ssr: {
    noExternal: ["html-diff-ts", "streamdown", "posthog-js", "posthog-js/react"],
  },
  plugins: [
    tailwindcss(),
    reactRouter(),
    tsconfigPaths(),
    sentryReactRouter(sentryConfig, config),
    // remove data-testid from production builds
    // process.env.NODE_ENV === "production" &&
    //   removeAttr({
    //     extensions: ["tsx"],
    //     attributes: ["data-testid"],
    //   }),
  ],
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
