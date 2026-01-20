import path from "path"
import { fileURLToPath } from "url"
import { defineConfig, devices } from "@playwright/test"
import dotenv from "dotenv"

const __dirname = path.dirname(fileURLToPath(import.meta.url))

// Load environment-specific .env file
// Use TEST_ENV to switch between dev/prod, defaults to dev
const envFile = process.env.TEST_ENV ? `.env.e2e.${process.env.TEST_ENV}` : ".env.e2e.dev"
dotenv.config({ path: path.resolve(__dirname, envFile) })

/**
 * See https://playwright.dev/docs/test-configuration.
 */
export default defineConfig({
  timeout: 180 * 1000, // 3 minutes per test default timeout
  expect: {
    timeout: 45000, // 45 seconds for expect assertions
    toHaveScreenshot: {
      maxDiffPixelRatio: 0.02,
    },
  },
  testDir: "./tests",
  outputDir: "./test-results",
  // Screenshots: Platform-specific (linux/darwin/win32), only commit Linux screenshots
  snapshotPathTemplate: "{testDir}/__screenshots__/{testFilePath}/{arg}{-projectName}{-snapshotSuffix}{ext}",
  /* Run tests in files in parallel */
  fullyParallel: true,
  /* Fail the build on CI if you accidentally left test.only in the source code. */
  forbidOnly: !!process.env.CI,
  /* Retry on CI only */
  retries: process.env.CI ? 1 : 0,
  /* Opt out of parallel tests on CI. */
  workers: process.env.CI ? 4 : 2,
  /* Reporter to use. See https://playwright.dev/docs/test-reporters */
  reporter: process.env.CI
    ? [["list"], ["html", { outputFolder: "./playwright-report" }], ["github"]]
    : [["html", { outputFolder: "./playwright-report" }]],
  /* Shared settings for all the projects below. See https://playwright.dev/docs/api/class-testoptions. */
  use: {
    baseURL: process.env.BASE_URL || "http://localhost:3000",
    trace: process.env.CI ? "off" : "retain-on-failure",
    screenshot: "only-on-failure",
    /* Timeout for individual actions like click, fill, etc. */
    actionTimeout: 30000, // 30 seconds
  },

  /* Configure projects for major browsers */
  projects: [
    { name: "setup", testMatch: /.*\.setup\.ts/ },
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        storageState: path.join(__dirname, "playwright/.auth/user.json"),
        viewport: { width: 1920, height: 1080 },
        launchOptions: {
          args: ["--start-maximized"],
        },
      },
      dependencies: ["setup"],
    },
    {
      name: "webkit",
      use: {
        ...devices["Desktop Safari"],
        storageState: path.join(__dirname, "playwright/.auth/user.json"),
        viewport: { width: 1920, height: 1080 },
      },
      dependencies: ["setup"],
    },
    {
      name: "edge",
      use: {
        ...devices["Desktop Edge"],
        storageState: path.join(__dirname, "playwright/.auth/user.json"),
        viewport: { width: 1920, height: 1080 },
        launchOptions: {
          args: ["--start-maximized"],
        },
      },
      dependencies: ["setup"],
    },
  ],
})
