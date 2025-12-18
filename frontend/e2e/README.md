# E2E Testing Guide

## Screenshot Testing

Visual regression testing with Playwright validates editor rendering. Linux screenshots serve as the baseline for CI/CD.

**Key Points:**

- Linux screenshots committed via Git LFS
- Windows/Mac screenshots auto-generated locally, gitignored
- Use Docker to generate Linux baselines

## Setup

**Prerequisites:** Docker Desktop, Git LFS (`git lfs install`)

**Generate Linux Screenshots:**

```powershell
# From frontend directory
docker run --rm -v ${PWD}:/work -w /work mcr.microsoft.com/playwright:v1.57.0-noble bash -c "cd e2e && npx playwright test tests/editor/master-document-validation.spec.ts --update-snapshots"
```

## Running Tests

Headless mode is more stable for screenshot tests:

```powershell
cd e2e
npm run test:dev
npm run test:dev tests/editor/master-document-validation.spec.ts
```

## Updating Baselines

When UI changes, regenerate Linux screenshots with Docker command above, then:

```bash
git add e2e/tests/__screenshots__/**/*-linux.png
git commit -m "Update screenshot baselines"
```

## Troubleshooting

**Playwright version mismatch:** Match Docker image to `@playwright/test` in `package.json` (e.g., `^1.57.0` → `v1.57.0-noble`)

**Cross-platform differences:** Expected - only Linux screenshots are committed

## Creating New Tests

```typescript
await editorPage.takeAndAssertScrollingScreenshots("test-name", 20)
```

await editorPage.takeAndAssertScrollingScreenshots("my-test-name", 5) // 5 screenshots
})

```

Then generate Linux baselines as described above.
```
