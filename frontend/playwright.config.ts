// import path from "path"
// import { fileURLToPath } from "url"
// import { defineConfig, devices } from "@playwright/test"
// /**
//  * Read environment variables from file.
//  * https://github.com/motdotla/dotenv
//  */
// import dotenv from "dotenv"

// const __dirname = path.dirname(fileURLToPath(import.meta.url))
// dotenv.config({ path: path.resolve(__dirname, ".env.local") })

// /**
//  * See https://playwright.dev/docs/test-configuration.
//  */
// export default defineConfig({
//   testDir: "./tests",
//   snapshotPathTemplate: "{testDir}/screenshots/{testFilePath}/{arg}{ext}",
//   /* Run tests in files in parallel */
//   fullyParallel: true,
//   /* Fail the build on CI if you accidentally left test.only in the source code. */
//   forbidOnly: !!process.env.CI,
//   /* Retry on CI only */
//   retries: process.env.CI ? 1 : 0,
//   /* Opt out of parallel tests on CI. */
//   workers: 1,
//   /* Reporter to use. See https://playwright.dev/docs/test-reporters */
//   reporter: process.env.CI
//     ? [
//         ["list"], // Shows progress in CI logs
//         ["html"], // Generates HTML report
//         ["github"], // GitHub Actions annotations
//       ]
//     : "html",
//   /* Shared settings for all the projects below. See https://playwright.dev/docs/api/class-testoptions. */
//   use: {
//     /* Base URL to use in actions like `await page.goto('/')`. */
//     baseURL: process.env.BASE_URL || "http://localhost:3000",

//     /* Collect trace when retrying the failed test. See https://playwright.dev/docs/trace-viewer */
//     trace: "on-first-retry",
//     screenshot: "only-on-failure",
//   },

//   /* Configure projects for major browsers */
//   projects: [
//     { name: "auth-setup", testMatch: /.*auth\.setup\.ts/ },
//     {
//       name: "kb-setup",
//       testMatch: /.*kb\.setup\.ts/,
//       use: { storageState: "playwright/.auth/user.json" },
//       dependencies: ["auth-setup"],
//     },
//     {
//       name: "chromium",
//       testIgnore: /.*files\.spec\.ts/,
//       use: { ...devices["Desktop Chrome"], storageState: "playwright/.auth/user.json" },
//       dependencies: ["kb-setup"],
//     },
//     // we run file-operations at the end of all tests as they modify the state of the KB and can break other tests
//     {
//       name: "file-operations",
//       testMatch: /.*files\.spec\.ts/,
//       use: { ...devices["Desktop Chrome"], storageState: "playwright/.auth/user.json" },
//       dependencies: ["chromium"],
//       teardown: "kb-teardown",
//     },
//     {
//       name: "kb-teardown",
//       testMatch: /.*kb\.teardown\.ts/,
//       use: { storageState: "playwright/.auth/user.json" },
//     },

//     // {
//     //   name: "firefox",
//     //   use: { ...devices["Desktop Firefox"], storageState: "playwright/.auth/user.json" },
//     //   dependencies: ["kb-setup"],
//     //   teardown: "kb-teardown",
//     // },

//     // {
//     //   name: "webkit",
//     //   use: { ...devices["Desktop Safari"], storageState: "playwright/.auth/user.json" },
//     //   dependencies: ["kb-setup"],
//     //   teardown: "kb-teardown",
//     // },

//     /* Test against mobile viewports. */
//     // {
//     //   name: 'Mobile Chrome',
//     //   use: { ...devices['Pixel 5'] },
//     // },
//     // {
//     //   name: 'Mobile Safari',
//     //   use: { ...devices['iPhone 12'] },
//     // },

//     /* Test against branded browsers. */
//     // {
//     //   name: 'Microsoft Edge',
//     //   use: { ...devices['Desktop Edge'], channel: 'msedge' },
//     // },
//     // {
//     //   name: 'Google Chrome',
//     //   use: { ...devices['Desktop Chrome'], channel: 'chrome' },
//     // },
//   ],
//   timeout: 45_000,
//   expect: {
//     timeout: 25_000,
//     toHaveScreenshot: {
//       maxDiffPixels: 4000,
//       threshold: 0.3, // Animations can cause flakiness, so adding tolerance, default is 0.2
//     },
//   },

//   /* Run your local dev server before starting the tests */
//   ...(process.env.BASE_URL
//     ? {}
//     : {
//         webServer: {
//           command:
//             process.platform === "win32"
//               ? "cd .. && docker compose -f docker-compose.windows.yml up"
//               : "cd .. && docker compose up",
//           url: "http://localhost:3000",
//           reuseExistingServer: !process.env.CI,
//         },
//       }),
// })
