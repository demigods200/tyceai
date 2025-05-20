import { withSentryConfig } from "@sentry/nextjs";


/** @type {import('next').NextConfig} */
const nextConfig = {
  devIndicators: false,
}

export default withSentryConfig(nextConfig, {
  org: "tyce-cs",
  project: "javascript-nextjs",
  // Only print logs for uploading source maps in CI
  // Set to `true` to suppress logs
  silent: !process.env.CI,
  // Automatically tree-shake Sentry logger statements to reduce bundle size
  disableLogger: true,
  authToken: process.env.SENTRY_AUTH_TOKEN,
  // tunnelRoute: "/monitoring",  // To circumvent ad blockers we tunnel to server
  reactComponentAnnotation: {
    enabled: true,
  }
});
